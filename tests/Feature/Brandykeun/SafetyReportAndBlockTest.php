<?php

use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\Message;
use App\Models\PhotoAccessGrant;
use App\Models\Role;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserPhoto;
use App\Models\UserReport;
use App\Services\Brandykeun\SafetyService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
});

function createCandidate(array $attrs = []): User
{
    return User::factory()->participant()->create($attrs);
}

function createSafetyModerator(string $role = 'tim_aduan', array $permissions = ['reports'], array $attrs = []): User
{
    $user = User::factory()->moderator($role)->create($attrs);
    $roleModel = Role::where('name', $role)->firstOrFail();
    $roleModel->permissions()->delete();
    foreach ($permissions as $permission) {
        $roleModel->permissions()->create(['permission' => $permission]);
    }

    return $user->fresh();
}

function createTaarufRoom(User $sender, User $receiver, array $interestAttrs = [], array $roomAttrs = []): ChatRoom
{
    $interest = Interest::create(array_merge([
        'sender_id' => $sender->id,
        'receiver_id' => $receiver->id,
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
        'sender_approved_at' => now(),
        'receiver_approved_at' => now(),
        'sender_guardian_approved_at' => now(),
        'receiver_guardian_approved_at' => now(),
    ], $interestAttrs));

    return ChatRoom::create(array_merge([
        'interest_id' => $interest->id,
        'status' => 'unlocked',
    ], $roomAttrs));
}

function safetyPngUpload(string $name = 'bukti.png'): UploadedFile
{
    $pngBinary = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

    return UploadedFile::fake()->createWithContent($name, $pngBinary);
}

test('safety index renders active partner, blocked users, and submitted reports', function () {
    $alice = createCandidate(['gender' => 'female']);
    $bob = createCandidate(['gender' => 'male']);
    $blockedUser = createCandidate(['gender' => 'male']);

    $room = createTaarufRoom($alice, $bob);

    UserBlock::create([
        'blocker_id' => $alice->id,
        'blocked_id' => $blockedUser->id,
        'reason' => 'Tidak sesuai kriteria',
    ]);

    $report = UserReport::create([
        'reporter_id' => $alice->id,
        'reported_id' => $blockedUser->id,
        'reason' => 'Akun mencurigakan',
        'category' => 'Akun Palsu',
        'urgency' => 'sedang',
        'status' => 'open',
    ]);

    $this->actingAs($alice)
        ->get(route('brandykeun.safety.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('safety/index')
            ->where('activePartner.id', $bob->id)
            ->where('activePartner.chatRoomId', $room->id)
            ->has('blockedUsers', 1)
            ->where('blockedUsers.0.blockedUserId', $blockedUser->id)
            ->has('reports', 1)
            ->where('reports.0.ticketCode', 'REP-'.$report->id));
});

test('T13: category Lainnya requires single-line other_reason up to 100 chars', function (?string $otherReason) {
    $reporter = createCandidate(['gender' => 'female']);
    $reported = createCandidate(['gender' => 'male']);

    $this->actingAs($reporter)
        ->postJson(route('brandykeun.reports.store'), [
            'reported_id' => $reported->id,
            'category' => 'Lainnya',
            'other_reason' => $otherReason,
            'description' => 'Kronologi tambahan.',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('other_reason');

    expect(UserReport::count())->toBe(0);
})->with([
    'empty' => [''],
    'null' => [null],
    'whitespace only' => ['   '],
    'newline lf' => ["Baris satu\nBaris dua"],
    'newline crlf' => ["Baris satu\r\nBaris dua"],
    'exceeds 100 chars' => [str_repeat('a', 101)],
]);

test('T13: valid category Lainnya populates other_reason and falls back reason when description is empty', function () {
    $reporter = createCandidate(['gender' => 'female']);
    $reported = createCandidate(['gender' => 'male']);

    $this->actingAs($reporter)
        ->post(route('brandykeun.reports.store'), [
            'reported_id' => $reported->id,
            'category' => 'Lainnya',
            'other_reason' => 'Menggunakan bahasa yang kurang sopan',
            'description' => '',
        ])
        ->assertRedirect(route('brandykeun.safety.index'))
        ->assertSessionHas('ticket');

    $report = UserReport::firstOrFail();

    expect($report->category)->toBe('Lainnya')
        ->and($report->other_reason)->toBe('Menggunakan bahasa yang kurang sopan')
        ->and($report->reason)->toBe('Menggunakan bahasa yang kurang sopan')
        ->and($report->urgency)->toBe('rendah')
        ->and($report->status)->toBe('open');
});

test('T14: profile report with null chat_room_id does not freeze active chat room', function () {
    $reporter = createCandidate(['gender' => 'female']);
    $reported = createCandidate(['gender' => 'male']);
    $room = createTaarufRoom($reporter, $reported);

    $this->actingAs($reporter)
        ->post(route('brandykeun.reports.store'), [
            'reported_id' => $reported->id,
            'category' => 'Penipuan / Permintaan Uang',
            'description' => 'Meminta transfer dana di bio profil.',
            'chat_room_id' => null,
        ])
        ->assertRedirect(route('brandykeun.safety.index'));

    $report = UserReport::firstOrFail();

    expect($report->chat_room_id)->toBeNull()
        ->and($report->urgency)->toBe('kritis')
        ->and($room->fresh()->status)->toBe('unlocked');
});

test('T22: room report freezes room, stores evidence_messages and attachment, and appears in admin reports', function () {
    $reporter = createCandidate(['gender' => 'female']);
    $reported = createCandidate(['gender' => 'male', 'name' => 'Ahmad Terlapor']);
    $room = createTaarufRoom($reporter, $reported);

    $sha = hash('sha256', 'ciphertext-payload');
    $message = Message::create([
        'room_id' => $room->id,
        'sender_id' => $reported->id,
        'sender_role' => 'candidate',
        'content' => 'ciphertext-base64',
        'is_encrypted' => true,
        'iv' => 'iv-base64',
        'key_version' => 1,
        'ciphertext_sha256' => $sha,
    ]);

    $this->actingAs($reporter)
        ->get(route('brandykeun.reports.create', ['ruang' => $room->id, 'subjek' => $reported->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('safety/report-new')
            ->where('room.id', $room->id)
            ->where('selectedSubjectId', $reported->id)
            ->has('roomMessages', 1)
            ->where('roomMessages.0.id', $message->id)
            ->where('roomMessages.0.is_encrypted', true));

    $this->actingAs($reporter)
        ->post(route('brandykeun.reports.store'), [
            'reported_id' => $reported->id,
            'category' => 'Pelecehan',
            'description' => 'Mengirim pesan tidak pantas di ruang taaruf.',
            'chat_room_id' => $room->id,
            'evidence_messages' => [
                [
                    'message_id' => $message->id,
                    'plaintext' => 'Pesan bukti yang sudah didekripsi',
                ],
            ],
            'attachment' => safetyPngUpload('bukti-chat.png'),
        ])
        ->assertRedirect(route('brandykeun.safety.index'))
        ->assertSessionHas('ticket');

    $report = UserReport::firstOrFail();

    expect($room->fresh()->status)->toBe('blocked')
        ->and($report->chat_room_id)->toBe($room->id)
        ->and($report->urgency)->toBe('tinggi')
        ->and($report->evidence_url)->not->toBeNull()
        ->and(Storage::disk('local')->exists($report->evidence_url))->toBeTrue()
        ->and($report->evidence_messages)->toHaveCount(1)
        ->and($report->evidence_messages[0]['message_id'])->toBe($message->id)
        ->and($report->evidence_messages[0]['sender_id'])->toBe($reported->id)
        ->and($report->evidence_messages[0]['sender_name'])->toBe('Ahmad Terlapor')
        ->and($report->evidence_messages[0]['plaintext'])->toBe('Pesan bukti yang sudah didekripsi')
        ->and($report->evidence_messages[0]['ciphertext_sha256'])->toBe($sha);

    // Moderator sees the report and decrypted evidence_messages in /admin/laporan
    $moderator = createSafetyModerator('tim_aduan', ['reports']);
    $this->actingAs($moderator, 'admin')
        ->get(route('admin.reports'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/reports')
            ->has('tickets', 1)
            ->where('tickets.0.id', 'REP-'.$report->id)
            ->where('tickets.0.transcript.0.text', 'Pesan bukti yang sudah didekripsi')
            ->where('tickets.0.transcript.0.flagged', true)
            ->where('tickets.0.attachment', true));
});

test('room report rejects mismatched subject, unauthorized reporter, self-report, and cross-room messages', function () {
    $reporter = createCandidate(['gender' => 'female']);
    $partner = createCandidate(['gender' => 'male']);
    $stranger = createCandidate(['gender' => 'male']);

    $room = createTaarufRoom($reporter, $partner);
    $otherRoom = createTaarufRoom($partner, $stranger);
    $foreignMsg = Message::create([
        'room_id' => $otherRoom->id,
        'sender_id' => $stranger->id,
        'sender_role' => 'candidate',
        'content' => 'Foreign message',
    ]);

    // Mismatched subject (stranger is not part of $room)
    $this->actingAs($reporter)
        ->post(route('brandykeun.reports.store'), [
            'reported_id' => $stranger->id,
            'category' => 'Pelecehan',
            'description' => 'Test',
            'chat_room_id' => $room->id,
        ])
        ->assertNotFound();

    // Non-member reporting $room
    $this->actingAs($stranger)
        ->post(route('brandykeun.reports.store'), [
            'reported_id' => $partner->id,
            'category' => 'Pelecehan',
            'description' => 'Test',
            'chat_room_id' => $room->id,
        ])
        ->assertForbidden();

    // Self-report
    $this->actingAs($reporter)
        ->postJson(route('brandykeun.reports.store'), [
            'reported_id' => $reporter->id,
            'category' => 'Pelecehan',
            'description' => 'Test',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('reported_id');

    // Cross-room evidence message tampering
    $this->actingAs($reporter)
        ->postJson(route('brandykeun.reports.store'), [
            'reported_id' => $partner->id,
            'category' => 'Pelecehan',
            'description' => 'Test',
            'chat_room_id' => $room->id,
            'evidence_messages' => [
                ['message_id' => $foreignMsg->id, 'plaintext' => 'Palsu'],
            ],
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('evidence_messages');
});

test('T15: blocking user revokes active and pending photo grants, freezes shared room, prevents messages, and can be unblocked', function () {
    $alice = createCandidate(['gender' => 'female']);
    $bob = createCandidate(['gender' => 'male']);
    $charlie = createCandidate(['gender' => 'male']);

    $room = createTaarufRoom($alice, $bob);
    $interest = $room->interest;

    $alicePhoto = UserPhoto::create([
        'user_id' => $alice->id,
        'storage_path' => 'photos/alice.jpg',
        'mime_type' => 'image/jpeg',
        'is_primary' => true,
    ]);
    $bobPhoto = UserPhoto::create([
        'user_id' => $bob->id,
        'storage_path' => 'photos/bob.jpg',
        'mime_type' => 'image/jpeg',
        'is_primary' => true,
    ]);

    $grantActive = PhotoAccessGrant::create([
        'photo_id' => $alicePhoto->id,
        'owner_id' => $alice->id,
        'recipient_id' => $bob->id,
        'interest_id' => $interest->id,
        'status' => 'active',
        'confirmed_at' => now(),
    ]);
    $grantPending = PhotoAccessGrant::create([
        'photo_id' => $bobPhoto->id,
        'owner_id' => $bob->id,
        'recipient_id' => $alice->id,
        'interest_id' => $interest->id,
        'status' => 'pending_pendamping',
    ]);
    $unrelatedInterest = Interest::create([
        'sender_id' => $alice->id,
        'receiver_id' => $charlie->id,
        'status' => Interest::STATUS_BERHENTI,
        'current_stage' => 1,
    ]);
    $unrelatedGrant = PhotoAccessGrant::create([
        'photo_id' => $alicePhoto->id,
        'owner_id' => $alice->id,
        'recipient_id' => $charlie->id,
        'interest_id' => $unrelatedInterest->id,
        'status' => 'active',
        'confirmed_at' => now(),
    ]);

    $this->actingAs($alice)
        ->post(route('brandykeun.blocks.store'), [
            'blocked_id' => $bob->id,
            'reason' => 'Merasa tidak nyaman',
        ])
        ->assertRedirect();

    $safety = app(SafetyService::class);
    expect($safety->isBlockedBetween($alice->id, $bob->id))->toBeTrue()
        ->and($safety->isBlockedBetween($bob->id, $alice->id))->toBeTrue()
        ->and($grantActive->fresh()->status)->toBe('revoked')
        ->and($grantActive->fresh()->revoked_reason)->toBe('blocked')
        ->and($grantActive->fresh()->revoked_at)->not->toBeNull()
        ->and($grantPending->fresh()->status)->toBe('revoked')
        ->and($grantPending->fresh()->revoked_reason)->toBe('blocked')
        ->and($unrelatedGrant->fresh()->status)->toBe('active')
        ->and($room->fresh()->status)->toBe('blocked');

    // Sending further chat messages in the frozen room is forbidden for both users
    $this->actingAs($bob)
        ->post(route('chat.store', $room), ['content' => 'Halo masih bisa?'])
        ->assertForbidden();

    $this->actingAs($alice)
        ->post(route('chat.store', $room), ['content' => 'Tes'])
        ->assertForbidden();

    // Unblock removes the UserBlock record
    $this->actingAs($alice)
        ->delete(route('brandykeun.blocks.destroy', $bob))
        ->assertRedirect();

    expect($safety->isBlockedBetween($alice->id, $bob->id))->toBeFalse()
        ->and(UserBlock::where('blocker_id', $alice->id)->where('blocked_id', $bob->id)->exists())->toBeFalse();
});

test('evidence endpoint enforces dual-guard authorization and streams with private no-store cache headers', function () {
    $reporter = createCandidate(['gender' => 'female']);
    $reported = createCandidate(['gender' => 'male']);
    $otherUser = createCandidate(['gender' => 'female']);

    $path = safetyPngUpload('bukti.png')->store("reports/{$reporter->id}", 'local');
    $report = UserReport::create([
        'reporter_id' => $reporter->id,
        'reported_id' => $reported->id,
        'reason' => 'Bukti pelanggaran',
        'category' => 'Konten Tidak Pantas',
        'urgency' => 'sedang',
        'status' => 'open',
        'evidence_url' => $path,
    ]);

    // Guest -> 403
    $this->get(route('brandykeun.reports.evidence', $report))
        ->assertForbidden();

    // Reported / unrelated web user -> 403
    $this->actingAs($reported)
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertForbidden();
    $this->actingAs($otherUser)
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertForbidden();

    // Reporter -> 200 with Cache-Control: private, no-store
    $reporterResp = $this->actingAs($reporter)
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertOk();
    expect($reporterResp->headers->get('Cache-Control'))->toContain('private')
        ->and($reporterResp->headers->get('Cache-Control'))->toContain('no-store');

    // Moderator without reports permission -> 403
    auth()->guard('web')->logout();
    $kycOnlyMod = createSafetyModerator('reviewer_kyc', ['kyc_view']);
    $this->actingAs($kycOnlyMod, 'admin')
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertForbidden();

    // Sanctioned moderator with reports permission -> 403
    $sanctionedMod = createSafetyModerator('tim_aduan', ['reports'], ['is_blocked' => true]);
    $this->actingAs($sanctionedMod, 'admin')
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertForbidden();

    // Active moderator with reports permission -> 200
    $validMod = createSafetyModerator('tim_aduan', ['reports']);
    $modResp = $this->actingAs($validMod, 'admin')
        ->get(route('brandykeun.reports.evidence', $report))
        ->assertOk();
    expect($modResp->headers->get('Cache-Control'))->toContain('private')
        ->and($modResp->headers->get('Cache-Control'))->toContain('no-store');
});
