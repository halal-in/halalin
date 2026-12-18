<?php

use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\TaarufStageSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

function makeRole(string $name): Role
{
    return Role::query()->firstOrCreate(['name' => $name]);
}

function makePortalFixture(bool $viaPendampingAssociation = false): array
{
    $candidateRole = makeRole('candidate');
    $guardianRole = makeRole('guardian');

    $sender = User::factory()->create([
        'role_id' => $candidateRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
        'age' => '26',
        'location' => 'Bandung',
    ]);
    $receiver = User::factory()->create([
        'role_id' => $candidateRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
        'age' => '24',
        'location' => 'Jakarta',
    ]);
    $senderGuardian = User::factory()->create([
        'role_id' => $guardianRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
    ]);
    $receiverGuardian = User::factory()->create([
        'role_id' => $guardianRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
    ]);
    $outsiderGuardian = User::factory()->create([
        'role_id' => $guardianRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
    ]);

    if ($viaPendampingAssociation) {
        $sender->pendampingAssociation()->create([
            'pendamping_id' => $senderGuardian->id,
            'accepted_at' => now(),
        ]);
        $receiver->pendampingAssociation()->create([
            'pendamping_id' => $receiverGuardian->id,
            'accepted_at' => now(),
        ]);
    } else {
        Guardian::query()->create([
            'user_id' => $senderGuardian->id,
            'ward_user_id' => $sender->id,
        ]);
        Guardian::query()->create([
            'user_id' => $receiverGuardian->id,
            'ward_user_id' => $receiver->id,
        ]);
    }

    $interest = Interest::query()->create([
        'sender_id' => $sender->id,
        'receiver_id' => $receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'sender_approved_at' => now()->subDay(),
        'receiver_approved_at' => now()->subHours(12),
    ]);

    return compact(
        'sender',
        'receiver',
        'senderGuardian',
        'receiverGuardian',
        'outsiderGuardian',
        'interest',
    );
}

test('guests are redirected and non-guardian roles receive 403 Zawjan fallback on guardian portal', function () {
    $fixture = makePortalFixture();

    $this->get('/guardian/portal')->assertRedirect('/login');

    $this->actingAs($fixture['sender'])
        ->get('/guardian/portal')
        ->assertForbidden()
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/forbidden')
            ->where('status', 403)
            ->where('isGuardianPortal', true)
        );

    $waliRole = makeRole('wali');
    $waliUser = User::factory()->create([
        'role_id' => $waliRole->id,
        'email_verified_at' => now(),
        'is_verified' => true,
    ]);

    $this->actingAs($waliUser)
        ->get('/guardian/portal')
        ->assertForbidden()
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/forbidden')
            ->where('status', 403)
            ->where('isGuardianPortal', true)
        );
});

test('user with role guardian can access guardian portal', function () {
    $fixture = makePortalFixture();

    $this->actingAs($fixture['senderGuardian'])
        ->get('/guardian/portal')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guardian/portal')
            ->has('interests', 1)
        );
});

test('pending Pendamping reservations grant no portal, case, chat or channel access', function () {
    $fixture = makePortalFixture(viaPendampingAssociation: true);
    $guardian = $fixture['senderGuardian'];
    $interest = $fixture['interest'];
    $this->actingAs($guardian)->get('/guardian/portal')
        ->assertOk()->assertInertia(fn (Assert $page) => $page->has('interests', 0));
    $this->post("/guardian/interests/{$interest->id}/approve")->assertForbidden();
    expect($interest->refresh()->sender_guardian_approved_at)->toBeNull()
        ->and($guardian->pendampingAssignments()->count())->toBe(1);

    $interest->update(['status' => Interest::STATUS_LANJUT, 'current_stage' => 2]);
    $room = ChatRoom::create(['interest_id' => $interest->id, 'status' => 'unlocked']);
    $channel = Broadcast::getChannels()->get('chat.room.{roomId}');

    foreach (['view', 'pause', 'terminate', 'advanceStage', 'sendGuidance'] as $ability) {
        expect($guardian->can($ability, $interest))->toBeFalse();
    }
    expect(Guardian::guardianNamesForWards([$interest->sender_id, $interest->receiver_id]))->toBeEmpty()
        ->and($channel($guardian, $room->id))->toBeFalse()
        ->and($channel($fixture['sender'], $room->id))->toBeTrue();

    $this->get(route('chat', $room))->assertForbidden();
    $this->post(route('chat.store', $room), ['content' => 'Pesan'])->assertForbidden();
    $this->post("/guardian/chat-rooms/{$room->id}/guidance", ['body' => 'Arahan'])->assertForbidden();
    $this->assertDatabaseEmpty('messages');
});

test('a pending reservation cannot expand an existing guardian case list', function () {
    $fixture = makePortalFixture();
    $guardian = $fixture['senderGuardian'];
    $other = makePortalFixture();
    $other['sender']->pendampingAssociation()->create([
        'pendamping_id' => $guardian->id, 'accepted_at' => now(),
    ]);

    $this->actingAs($guardian)->get('/guardian/portal')->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('interests', 1)
            ->where('interests.0.id', $fixture['interest']->id));
    expect($guardian->can('view', $other['interest']))->toBeFalse();
});

test('outsider guardian cannot view or mutate unrelated ward interest', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];

    $this->actingAs($fixture['outsiderGuardian'])
        ->get('/guardian/portal')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('interests', 0));

    $this->actingAs($fixture['outsiderGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertForbidden();

    $this->actingAs($fixture['outsiderGuardian'])
        ->post("/guardian/interests/{$interest->id}/pause")
        ->assertForbidden();

    $this->actingAs($fixture['outsiderGuardian'])
        ->post("/guardian/interests/{$interest->id}/terminate", [
            'end_reason' => 'Unauthorized',
        ])
        ->assertForbidden();
});

test('sender guardian approval sets sender_guardian_approved_at and does not forge receiver guardian approval', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertRedirect();

    $interest->refresh();

    expect($interest->sender_guardian_approved_at)->not->toBeNull()
        ->and($interest->receiver_guardian_approved_at)->toBeNull()
        ->and($interest->status)->toBe(Interest::STATUS_JEDA)
        ->and($interest->current_stage)->toBe(1);
});

test('fourth party guardian approval activates taaruf into stage 2 with locked chat room', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update(['sender_guardian_approved_at' => now()->subHour()]);

    $this->actingAs($fixture['receiverGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertRedirect();

    $interest->refresh();
    $room = ChatRoom::query()->where('interest_id', $interest->id)->first();

    expect($interest->receiver_guardian_approved_at)->not->toBeNull()
        ->and($interest->status)->toBe(Interest::STATUS_LANJUT)
        ->and($interest->current_stage)->toBe(2)
        ->and($room)->not->toBeNull()
        ->and($room->status)->toBe('locked');
});

test('approve cannot be abused to unpause a stage 2 paused session', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 2,
        'sender_guardian_approved_at' => now()->subDay(),
        'receiver_guardian_approved_at' => now()->subDay(),
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertRedirect();

    $interest->refresh();

    expect($interest->status)->toBe(Interest::STATUS_JEDA)
        ->and($interest->current_stage)->toBe(2);
});

test('stage 4 guardian approvals record the correct guardian side and lock chat room when all four approve', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 4,
        'sender_guardian_approved_at' => now()->subDays(3),
        'receiver_guardian_approved_at' => now()->subDays(3),
        'stage4_sender_approved_at' => now()->subHour(),
        'stage4_receiver_approved_at' => now()->subHour(),
    ]);
    $room = ChatRoom::query()->create([
        'interest_id' => $interest->id,
        'status' => 'unlocked',
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertRedirect();

    $interest->refresh();
    expect($interest->stage4_sender_guardian_approved_at)->not->toBeNull()
        ->and($interest->stage4_receiver_guardian_approved_at)->toBeNull()
        ->and($interest->serious_proposed_at)->toBeNull()
        ->and($room->fresh()->status)->toBe('unlocked');

    $this->actingAs($fixture['receiverGuardian'])
        ->post("/guardian/interests/{$interest->id}/approve")
        ->assertRedirect();

    $interest->refresh();
    expect($interest->stage4_receiver_guardian_approved_at)->not->toBeNull()
        ->and($interest->serious_proposed_at)->not->toBeNull()
        ->and($room->fresh()->status)->toBe('locked');
});

test('guardian can pause and resume a stage 2 session', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 2,
        'sender_guardian_approved_at' => now()->subDay(),
        'receiver_guardian_approved_at' => now()->subDay(),
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/pause")
        ->assertRedirect();
    expect($interest->fresh()->status)->toBe(Interest::STATUS_JEDA);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/pause")
        ->assertRedirect();
    expect($interest->fresh()->status)->toBe(Interest::STATUS_LANJUT);
});

test('advancing from stage 2 to stage 3 requires consensus of both guardians before unlocking chat room', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 2,
        'sender_guardian_approved_at' => now()->subDay(),
        'receiver_guardian_approved_at' => now()->subDay(),
    ]);
    $room = ChatRoom::query()->create([
        'interest_id' => $interest->id,
        'status' => 'locked',
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/advance-stage")
        ->assertRedirect();

    $interest->refresh();
    expect($interest->sender_guardian_chat_approved_at)->not->toBeNull()
        ->and($interest->receiver_guardian_chat_approved_at)->toBeNull()
        ->and($interest->current_stage)->toBe(2)
        ->and($room->fresh()->status)->toBe('locked');

    $this->actingAs($fixture['receiverGuardian'])
        ->post("/guardian/interests/{$interest->id}/advance-stage")
        ->assertRedirect();

    $interest->refresh();
    expect($interest->receiver_guardian_chat_approved_at)->not->toBeNull()
        ->and($interest->current_stage)->toBe(3)
        ->and($room->fresh()->status)->toBe('unlocked')
        ->and($room->fresh()->expires_at)->not->toBeNull();
});

test('advancing from stage 3 to stage 4 does not prematurely set serious_proposed_at and system message is not flagged as guardian', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
        'sender_guardian_approved_at' => now()->subDays(2),
        'receiver_guardian_approved_at' => now()->subDays(2),
    ]);
    $room = ChatRoom::query()->create([
        'interest_id' => $interest->id,
        'status' => 'unlocked',
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/interests/{$interest->id}/advance-stage")
        ->assertRedirect();

    $interest->refresh();
    expect($interest->current_stage)->toBe(4)
        ->and($interest->serious_proposed_at)->toBeNull();

    $this->actingAs($fixture['senderGuardian'])
        ->get('/guardian/portal')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('interests.0.chat_room.messages.0.sender_role', 'system')
            ->where('interests.0.chat_room.messages.0.is_guardian', false)
        );
});

test('sendGuidance is forbidden when chat room is locked or interest is paused, and allowed when unlocked and active', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
    ]);
    $room = ChatRoom::query()->create([
        'interest_id' => $interest->id,
        'status' => 'locked',
    ]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/chat-rooms/{$room->id}/guidance", ['body' => 'Arahan saat terkunci'])
        ->assertForbidden();

    $room->update(['status' => 'unlocked']);
    $interest->update(['status' => Interest::STATUS_JEDA]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/chat-rooms/{$room->id}/guidance", ['body' => 'Arahan saat jeda'])
        ->assertForbidden();

    $interest->update(['status' => Interest::STATUS_LANJUT]);

    $this->actingAs($fixture['senderGuardian'])
        ->post("/guardian/chat-rooms/{$room->id}/guidance", ['body' => 'Semoga Allah mudahkan'])
        ->assertRedirect();

    expect(Message::query()->where('room_id', $room->id)->where('sender_role', 'guardian')->count())->toBe(1);
});

test('terminate records end_type, ended_by, ended_at, end_reason and blocks chat room', function () {
    $fixture = makePortalFixture();
    $interest = $fixture['interest'];
    $interest->update([
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
    ]);
    $room = ChatRoom::query()->create([
        'interest_id' => $interest->id,
        'status' => 'unlocked',
    ]);

    $this->actingAs($fixture['receiverGuardian'])
        ->post("/guardian/interests/{$interest->id}/terminate", [
            'end_reason' => 'Belum ada kecocokan visi keluarga.',
        ])
        ->assertRedirect();

    $interest->refresh();

    expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($interest->end_type)->toBe(Interest::END_TERMINATED)
        ->and($interest->end_reason)->toBe('Belum ada kecocokan visi keluarga.')
        ->and($interest->ended_by)->toBe($fixture['receiverGuardian']->id)
        ->and($interest->ended_at)->not->toBeNull()
        ->and($room->fresh()->status)->toBe('blocked');
});

test('TaarufStageSeeder seeds a valid guardian role account that can access guardian portal', function () {
    Storage::fake('local');
    $this->seed(TaarufStageSeeder::class);

    $wali = User::query()->where('email', 'wali.putri@zawjan.test')->first();
    $binaan = User::query()->where('email', 'putri@zawjan.test')->first();

    expect($wali)->not->toBeNull()
        ->and($wali->role?->name)->toBe('guardian')
        ->and($binaan)->not->toBeNull()
        ->and(Guardian::query()->where('user_id', $wali->id)->where('ward_user_id', $binaan->id)->exists())->toBeTrue()
        ->and(ChatRoom::query()->count())->toBe(2);

    $this->actingAs($wali)
        ->get('/guardian/portal')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('guardian/portal')
            ->has('interests', 1)
        );
});
