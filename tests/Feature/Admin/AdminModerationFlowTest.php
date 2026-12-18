<?php

use App\Models\AuditLog;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\UserReport;
use App\Notifications\AccountModerationNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\Events\BroadcastNotificationCreated;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

test('suspending a user pauses active ta\'aruf and sends a database notification', function () {
    actingAsModerator();
    $user = makeParticipant();
    $partner = makeParticipant();

    $interest = Interest::create([
        'sender_id' => $user->id,
        'receiver_id' => $partner->id,
        'status' => 'LANJUT',
    ]);

    $this->post(route('admin.users.suspend', $user), [
        'reason' => 'Meminta nomor pribadi di luar ruang ta\'aruf',
        'days' => 7,
    ])->assertRedirect();

    expect($user->fresh()->accountStatus())->toBe('suspended')
        ->and($interest->fresh()->status)->toBe('JEDA')
        ->and($user->notifications()->count())->toBe(1)
        ->and($user->notifications()->first()->data['action'])->toBe('user.suspended');
});

test('banning a user terminates active ta\'aruf, blocks chat rooms, and notifies the user', function () {
    $mod = actingAsModerator();
    $user = makeParticipant();
    $partner = makeParticipant();

    $interest = Interest::create([
        'sender_id' => $user->id,
        'receiver_id' => $partner->id,
        'status' => 'LANJUT',
    ]);

    $room = ChatRoom::create([
        'interest_id' => $interest->id,
        'status' => 'unlocked',
    ]);

    $this->post(route('admin.users.ban', $user), [
        'reason' => 'Pelanggaran berat berulang terhadap adab platform',
    ])->assertRedirect();

    $interest->refresh();
    $room->refresh();

    expect($user->fresh()->is_blocked)->toBeTrue()
        ->and($user->fresh()->accountStatus())->toBe('banned')
        ->and($interest->status)->toBe('BERHENTI')
        ->and($interest->end_type)->toBe('terminated')
        ->and($room->status)->toBe('blocked')
        ->and(AuditLog::where(['action' => 'user.banned', 'actor_id' => $mod->id, 'subject_id' => $user->id])->exists())->toBeTrue()
        ->and($user->notifications()->count())->toBe(1)
        ->and($user->notifications()->first()->data['action'])->toBe('user.banned');
});

test('restoring a sanctioned user clears suspension and block and sends a notification', function () {
    $mod = actingAsModerator();
    $user = makeParticipant([
        'is_blocked' => true,
        'suspended_until' => now()->addDays(7),
    ]);

    $this->post(route('admin.users.restore', $user), [
        'reason' => 'Banding diterima setelah klarifikasi dengan wali',
    ])->assertRedirect();

    $user->refresh();

    expect($user->is_blocked)->toBeFalse()
        ->and($user->suspended_until)->toBeNull()
        ->and($user->accountStatus())->toBe('active')
        ->and(AuditLog::where(['action' => 'user.restored', 'actor_id' => $mod->id, 'subject_id' => $user->id])->exists())->toBeTrue()
        ->and($user->notifications()->count())->toBe(1)
        ->and($user->notifications()->first()->data['action'])->toBe('user.restored');
});

test('kyc queue is ordered newest first and notifies user on decision', function () {
    actingAsModerator();

    $olderUser = makeParticipant(['name' => 'Pemohon Lama', 'is_verified' => false]);
    $older = KycVerification::create([
        'user_id' => $olderUser->id,
        'NIK' => '3201293849200011',
        'ktp_url' => 'kyc/ktp/old.jpg',
        'selfie_photo_url' => 'kyc/selfie/old.jpg',
        'status' => 'pending',
    ]);
    $older->forceFill(['created_at' => now()->subHours(5)])->saveQuietly();

    $newerUser = makeParticipant(['name' => 'Pemohon Baru', 'is_verified' => false]);
    $newer = KycVerification::create([
        'user_id' => $newerUser->id,
        'NIK' => '3201293849200012',
        'ktp_url' => 'kyc/ktp/new.jpg',
        'selfie_photo_url' => 'kyc/selfie/new.jpg',
        'status' => 'pending',
    ]);
    $newer->forceFill(['created_at' => now()->subMinutes(5)])->saveQuietly();

    $this->get(route('admin.kyc'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/kyc')
        ->where('applicants.0.name', 'Pemohon Baru')
        ->where('applicants.1.name', 'Pemohon Lama'));

    $this->post(route('admin.kyc.decide', $newer), [
        'decision' => 'approve',
        'checklist' => ['ktp', 'selfie', 'nik', 'age'],
    ])->assertRedirect();

    expect($newerUser->notifications()->count())->toBe(1)
        ->and($newerUser->notifications()->first()->data['category'])->toBe('kyc')
        ->and($newerUser->notifications()->first()->data['action'])->toBe('kyc.approved');
});

test('report dismissal does not notify reported user, while sanction does', function () {
    actingAsModerator();
    $reporter = makeParticipant();
    $reported = makeParticipant();

    $dismissedReport = UserReport::create([
        'reporter_id' => $reporter->id,
        'reported_id' => $reported->id,
        'category' => 'Kontak Pribadi',
        'reason' => 'Laporan awal tanpa bukti cukup',
        'urgency' => 'sedang',
        'status' => 'open',
    ]);

    $this->post(route('admin.reports.close', $dismissedReport), [
        'outcome' => 'dismiss',
        'note' => 'Tidak ditemukan pelanggaran',
    ])->assertRedirect();

    expect($reported->notifications()->count())->toBe(0);

    $sanctionReport = UserReport::create([
        'reporter_id' => $reporter->id,
        'reported_id' => $reported->id,
        'category' => 'Kontak Pribadi',
        'reason' => 'Memaksa meminta kontak pribadi',
        'urgency' => 'tinggi',
        'status' => 'open',
    ]);

    $this->post(route('admin.reports.close', $sanctionReport), [
        'outcome' => 'sanction',
        'sanction' => 'warning',
        'note' => 'Diberikan surat peringatan pertama',
    ])->assertRedirect();

    expect($reported->notifications()->count())->toBe(1)
        ->and($reported->notifications()->first()->data['action'])->toBe('user.warning');
});

test('users can mark a single notification or all notifications as read', function () {
    $user = makeParticipant();
    $user->notify(new AccountModerationNotification('kyc', 'approved', 'Verifikasi Disetujui', 'Akun Anda aktif.', '/verifikasi'));
    $user->notify(new AccountModerationNotification('sanction', 'warn', 'Peringatan Akun', 'Mohon jaga adab.', '/keamanan'));

    $firstId = $user->notifications()->first()->id;

    $this->actingAs($user)
        ->post(route('notifications.read', $firstId))
        ->assertRedirect('/verifikasi');

    expect($user->unreadNotifications()->count())->toBe(1);

    $this->actingAs($user)
        ->post(route('notifications.read-all'))
        ->assertRedirect();

    expect($user->unreadNotifications()->count())->toBe(0);
});

test('legacy kyc notification url is normalized to /verifikasi and open redirects are blocked', function () {
    $user = makeParticipant();
    $user->notify(new AccountModerationNotification('kyc', 'kyc.approved', 'KYC Lama', 'Test', '/kyc/verification'));
    $user->notify(new AccountModerationNotification('system', 'test', 'External', 'Test', 'https://evil.example/phish'));

    $kycNotif = $user->notifications()->where('data->action', 'kyc.approved')->first();
    $extNotif = $user->notifications()->where('data->action', 'test')->first();

    $this->actingAs($user)
        ->post(route('notifications.read', $kycNotif->id))
        ->assertRedirect('/verifikasi');

    $this->actingAs($user)
        ->from('/dashboard')
        ->post(route('notifications.read', $extNotif->id))
        ->assertRedirect('/dashboard');
});

test('admin shared notifications show pending kyc/reports and disappear once resolved', function () {
    actingAsModerator();
    $user = makeParticipant(['name' => 'Pemohon Notif', 'is_verified' => false]);
    $kyc = KycVerification::create([
        'user_id' => $user->id,
        'NIK' => '3201293849200099',
        'ktp_url' => 'kyc/ktp/n.jpg',
        'selfie_photo_url' => 'kyc/selfie/n.jpg',
        'status' => 'pending',
    ]);

    $this->get(route('admin.dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('admin.notifications', 1)
        ->where('admin.notifications.0.url', '/admin/verifikasi-kyc'));

    $this->post(route('admin.kyc.decide', $kyc), [
        'decision' => 'approve',
        'checklist' => ['ktp', 'selfie', 'nik', 'age'],
    ])->assertRedirect();

    $this->get(route('admin.dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->has('admin.notifications', 0));
});

test('moderation notifications broadcast on the user private channel', function () {
    Event::fake([BroadcastNotificationCreated::class]);
    actingAsModerator();
    $user = makeParticipant();

    $this->post(route('admin.users.warn', $user), [
        'reason' => 'Pelanggaran adab ringan',
    ])->assertRedirect();

    Event::assertDispatched(BroadcastNotificationCreated::class, function (BroadcastNotificationCreated $event) use ($user) {
        return $event->notifiable->is($user)
            && ($event->data['category'] ?? null) === 'sanction'
            && ($event->data['action'] ?? null) === 'user.warned';
    });
});
