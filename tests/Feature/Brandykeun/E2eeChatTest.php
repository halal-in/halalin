<?php

use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\ChatRoomKey;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserE2eeKey;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);

    $this->sender = User::factory()->candidate()->male()->create();
    $this->receiver = User::factory()->candidate()->female()->create();
    $this->senderGuardian = User::factory()->guardian()->create();
    $this->receiverGuardian = User::factory()->guardian()->create();
    $this->outsider = User::factory()->candidate()->create();

    Guardian::create(['user_id' => $this->senderGuardian->id, 'ward_user_id' => $this->sender->id]);
    Guardian::create(['user_id' => $this->receiverGuardian->id, 'ward_user_id' => $this->receiver->id]);

    $this->interest = Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
        'sender_approved_at' => now(),
        'receiver_approved_at' => now(),
        'sender_guardian_approved_at' => now(),
        'receiver_guardian_approved_at' => now(),
    ]);

    $this->room = ChatRoom::create([
        'interest_id' => $this->interest->id,
        'status' => 'unlocked',
        'expires_at' => now()->addDays(7),
    ]);
});

function sampleJwk(string $modulusSuffix = 'abc'): array
{
    return [
        'kty' => 'RSA',
        'n' => 'sampleModulus_'.$modulusSuffix,
        'e' => 'AQAB',
        'alg' => 'RSA-OAEP-256',
        'ext' => true,
        'key_ops' => ['encrypt'],
    ];
}

test('authenticated user can upsert their e2ee public key and query keys scoped to active room members', function () {
    $senderFingerprint = hash('sha256', 'sender-key');
    $receiverFingerprint = hash('sha256', 'receiver-key');
    $outsiderFingerprint = hash('sha256', 'outsider-key');

    $this->actingAs($this->sender)
        ->postJson(route('brandykeun.e2ee.keys.store'), [
            'public_key_jwk' => sampleJwk('sender'),
            'key_fingerprint' => $senderFingerprint,
        ])
        ->assertOk()
        ->assertJsonPath('key.user_id', $this->sender->id)
        ->assertJsonPath('key.key_fingerprint', $senderFingerprint);

    UserE2eeKey::create([
        'user_id' => $this->receiver->id,
        'public_key_jwk' => sampleJwk('receiver'),
        'key_fingerprint' => $receiverFingerprint,
    ]);

    UserE2eeKey::create([
        'user_id' => $this->outsider->id,
        'public_key_jwk' => sampleJwk('outsider'),
        'key_fingerprint' => $outsiderFingerprint,
    ]);

    $response = $this->actingAs($this->sender)
        ->getJson(route('brandykeun.e2ee.keys.index', [
            'user_ids' => [$this->receiver->id, $this->outsider->id],
        ]))
        ->assertOk();

    $response->assertJsonPath('myKey.key_fingerprint', $senderFingerprint);

    $keys = $response->json('keys');
    expect($keys)->toHaveKey((string) $this->receiver->id)
        ->and($keys)->not->toHaveKey((string) $this->outsider->id);
});

test('all four room members can store and fetch room keys while non-members get 403 and unauthorized member ids return 422', function () {
    foreach ([$this->sender, $this->receiver, $this->senderGuardian, $this->receiverGuardian] as $member) {
        UserE2eeKey::create([
            'user_id' => $member->id,
            'public_key_jwk' => sampleJwk((string) $member->id),
            'key_fingerprint' => hash('sha256', 'key-'.$member->id),
        ]);
    }

    $this->actingAs($this->sender)
        ->postJson(route('brandykeun.e2ee.room-keys.store', $this->room), [
            'key_version' => 1,
            'keys' => [
                ['user_id' => $this->sender->id, 'encrypted_room_key' => base64_encode('wrapped-sender')],
                ['user_id' => $this->receiver->id, 'encrypted_room_key' => base64_encode('wrapped-receiver')],
                ['user_id' => $this->senderGuardian->id, 'encrypted_room_key' => base64_encode('wrapped-sg')],
                ['user_id' => $this->receiverGuardian->id, 'encrypted_room_key' => base64_encode('wrapped-rg')],
            ],
        ])
        ->assertOk()
        ->assertJsonPath('keyVersion', 1)
        ->assertJsonPath('storedCount', 4);

    foreach ([$this->sender, $this->receiver, $this->senderGuardian, $this->receiverGuardian] as $member) {
        $res = $this->actingAs($member)
            ->getJson(route('brandykeun.e2ee.room-keys.show', $this->room))
            ->assertOk();

        expect($res->json('myKeys'))->toHaveCount(1)
            ->and($res->json('latestKeyVersion'))->toBe(1)
            ->and($res->json('memberIds'))->toContain($this->sender->id, $this->receiver->id, $this->senderGuardian->id, $this->receiverGuardian->id);
    }

    $this->actingAs($this->outsider)
        ->getJson(route('brandykeun.e2ee.room-keys.show', $this->room))
        ->assertForbidden();

    $this->actingAs($this->outsider)
        ->postJson(route('brandykeun.e2ee.room-keys.store', $this->room), [
            'key_version' => 2,
            'keys' => [
                ['user_id' => $this->outsider->id, 'encrypted_room_key' => base64_encode('bad')],
            ],
        ])
        ->assertForbidden();

    $this->actingAs($this->sender)
        ->postJson(route('brandykeun.e2ee.room-keys.store', $this->room), [
            'key_version' => 2,
            'keys' => [
                ['user_id' => $this->outsider->id, 'encrypted_room_key' => base64_encode('unauthorized')],
            ],
        ])
        ->assertStatus(422);

    expect(ChatRoomKey::where('room_id', $this->room->id)->where('user_id', $this->outsider->id)->exists())->toBeFalse();
});

test('chat messages support encrypted envelopes and backward-compatible plaintext messages', function () {
    Event::fake([MessageSent::class]);

    $ciphertext = base64_encode('encrypted-payload-bytes');
    $iv = base64_encode('123456789012');
    $sha256 = hash('sha256', $ciphertext);

    $this->actingAs($this->sender)
        ->post(route('chat.store', $this->room), [
            'content' => $ciphertext,
            'is_encrypted' => true,
            'iv' => $iv,
            'key_version' => 1,
            'ciphertext_sha256' => $sha256,
        ])
        ->assertRedirect();

    $encryptedMsg = Message::where('room_id', $this->room->id)->latest('id')->first();
    expect($encryptedMsg)->not->toBeNull()
        ->and($encryptedMsg->content)->toBe($ciphertext)
        ->and($encryptedMsg->is_encrypted)->toBeTrue()
        ->and($encryptedMsg->iv)->toBe($iv)
        ->and($encryptedMsg->key_version)->toBe(1)
        ->and($encryptedMsg->ciphertext_sha256)->toBe($sha256);

    Event::assertDispatched(MessageSent::class, function (MessageSent $event) use ($iv, $sha256) {
        $payload = $event->broadcastWith()['message'];

        return $payload['isEncrypted'] === true
            && $payload['iv'] === $iv
            && $payload['keyVersion'] === 1
            && $payload['ciphertextSha256'] === $sha256;
    });

    // Backward-compatible plaintext submission without E2EE fields
    $this->actingAs($this->receiver)
        ->post(route('chat.store', $this->room), [
            'content' => 'Assalamualaikum, salam kenal.',
        ])
        ->assertRedirect();

    $plainMsg = Message::where('room_id', $this->room->id)->latest('id')->first();
    expect($plainMsg)->not->toBeNull()
        ->and($plainMsg->content)->toBe('Assalamualaikum, salam kenal.')
        ->and($plainMsg->is_encrypted)->toBeFalse()
        ->and($plainMsg->iv)->toBeNull()
        ->and($plainMsg->key_version)->toBe(1);

    // Chat page Inertia props expose status, partnerId, and message E2EE metadata
    $this->actingAs($this->sender)
        ->get(route('chat', $this->room))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/page')
            ->where('room.status', 'unlocked')
            ->where('room.partnerId', $this->receiver->id)
            ->has('initialMessages', 2)
            ->where('initialMessages.0.isEncrypted', true)
            ->where('initialMessages.1.isEncrypted', false)
        );
});

test('guardian guidance endpoint supports encrypted and plaintext messages', function () {
    Event::fake([MessageSent::class]);

    $ciphertext = base64_encode('guardian-encrypted-guidance');
    $iv = base64_encode('123456789012');
    $sha256 = hash('sha256', $ciphertext);

    $this->actingAs($this->senderGuardian)
        ->post(route('guardian.chat.guidance', $this->room), [
            'body' => $ciphertext,
            'is_encrypted' => true,
            'iv' => $iv,
            'key_version' => 2,
            'ciphertext_sha256' => $sha256,
        ])
        ->assertRedirect();

    $guidanceEncrypted = Message::where('room_id', $this->room->id)->latest('id')->first();
    expect($guidanceEncrypted->sender_role)->toBe('guardian')
        ->and($guidanceEncrypted->is_encrypted)->toBeTrue()
        ->and($guidanceEncrypted->key_version)->toBe(2)
        ->and($guidanceEncrypted->ciphertext_sha256)->toBe($sha256);

    $this->actingAs($this->receiverGuardian)
        ->post(route('guardian.chat.guidance', $this->room), [
            'body' => 'Jaga adab komunikasi selama taaruf.',
        ])
        ->assertRedirect();

    $guidancePlain = Message::where('room_id', $this->room->id)->latest('id')->first();
    expect($guidancePlain->sender_role)->toBe('guardian')
        ->and($guidancePlain->is_encrypted)->toBeFalse()
        ->and($guidancePlain->content)->toBe('Jaga adab komunikasi selama taaruf.');
});

test('chat room policy denies sendMessage when a user block exists between participants', function () {
    expect($this->sender->can('sendMessage', $this->room))->toBeTrue()
        ->and($this->receiver->can('sendMessage', $this->room))->toBeTrue();

    UserBlock::create([
        'blocker_id' => $this->receiver->id,
        'blocked_id' => $this->sender->id,
        'reason' => 'Memilih berhenti sementara',
    ]);

    expect($this->sender->can('sendMessage', $this->room))->toBeFalse()
        ->and($this->receiver->can('sendMessage', $this->room))->toBeFalse();

    $this->actingAs($this->sender)
        ->post(route('chat.store', $this->room), [
            'content' => 'Pesan setelah blokir',
        ])
        ->assertForbidden();
});
