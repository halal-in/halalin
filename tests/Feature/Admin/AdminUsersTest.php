<?php

use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

test('the user directory lists participants only, 15 per page', function () {
    actingAsModerator();
    User::factory()->participant()->count(17)->create();
    makeModerator('ustaz');

    $this->get(route('admin.users'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/users')
        ->has('users', 15)
        ->where('pagination.total', 17)
        ->where('pagination.lastPage', 2)
        ->has('users.0', fn (Assert $u) => $u->hasAll(['id', 'code', 'name', 'gender', 'age', 'city', 'kyc', 'wali', 'account', 'taaruf', 'registered', 'lastSeen', 'note', 'action']))
        ->has('stats', 6)
        ->where('stats.0.value', '17'));
});

test('filters narrow the directory on the server', function () {
    actingAsModerator();
    makeParticipant(['name' => 'Fajar Maulana', 'gender' => 'ikhwan']);
    makeParticipant(['name' => 'Annisa Tri', 'gender' => 'akhwat']);
    makeParticipant(['name' => 'Hendra Gunawan', 'gender' => 'ikhwan', 'suspended_until' => now()->addDays(3)]);
    makeParticipant(['name' => 'Fikri M', 'gender' => 'ikhwan', 'is_blocked' => true]);
    makeParticipant(['name' => 'Dimas P', 'gender' => 'ikhwan', 'is_verified' => false]);

    $names = fn (array $query) => collect($this->get(route('admin.users', $query))->viewData('page')['props']['users'])->pluck('name')->all();

    expect($names(['q' => 'fajar']))->toBe(['Fajar Maulana'])
        ->and($names(['gender' => 'akhwat']))->toBe(['Annisa Tri'])
        ->and($names(['status' => 'suspended']))->toBe(['Hendra Gunawan'])
        ->and($names(['status' => 'banned']))->toBe(['Fikri M'])
        ->and($names(['status' => 'review']))->toBe(['Dimas P'])
        ->and($names(['status' => 'active']))->toEqualCanonicalizing(['Fajar Maulana', 'Annisa Tri']);
});

test('wali status comes from guardian approval on the user\'s side of a ta\'aruf', function () {
    actingAsModerator();
    $ikhwan = makeParticipant(['name' => 'Ikhwan A', 'gender' => 'ikhwan']);
    $akhwat = makeParticipant(['name' => 'Akhwat B', 'gender' => 'akhwat']);
    makeParticipant(['name' => 'Tanpa Wali', 'gender' => 'ikhwan']);
    Interest::create(['sender_id' => $ikhwan->id, 'receiver_id' => $akhwat->id, 'status' => 'LANJUT', 'receiver_guardian_approved_at' => now()]);

    $names = fn (array $query) => collect($this->get(route('admin.users', $query))->viewData('page')['props']['users'])->pluck('name')->all();

    expect($names(['wali' => 'verified']))->toBe(['Akhwat B'])
        ->and($names(['wali' => 'unverified']))->toEqualCanonicalizing(['Ikhwan A', 'Tanpa Wali']);
});

test('a warning needs a reason and increments the counter with an audit entry', function () {
    $mod = actingAsModerator('tim_aduan', ['dashboard', 'sanctions']);
    $user = makeParticipant();

    $this->post(route('admin.users.warn', $user), ['reason' => ''])->assertSessionHasErrors('reason');
    expect($user->fresh()->warning_count)->toBe(0);

    $this->post(route('admin.users.warn', $user), ['reason' => 'Bercanda berlebihan di ruang ta\'aruf'])->assertRedirect();

    expect($user->fresh()->warning_count)->toBe(1)
        ->and(AuditLog::where(['action' => 'user.warned', 'actor_id' => $mod->id, 'subject_id' => $user->id])->exists())->toBeTrue();
});

test('suspending sets suspended_until and is logged', function () {
    actingAsModerator('tim_aduan', ['dashboard', 'sanctions']);
    $user = makeParticipant();

    $this->post(route('admin.users.suspend', $user), ['reason' => 'Meminta nomor WA', 'days' => 7])->assertRedirect();

    expect($user->fresh()->suspended_until->isBetween(now()->addDays(7)->subMinute(), now()->addDays(7)->addMinute()))->toBeTrue()
        ->and($user->fresh()->accountStatus())->toBe('suspended')
        ->and(AuditLog::where('action', 'user.suspended')->where('subject_id', $user->id)->value('meta'))->toMatchArray(['reason' => 'Meminta nomor WA', 'days' => 7]);
});

test('sanctions need the sanctions permission', function () {
    actingAsModerator('reviewer_kyc', ['dashboard', 'kyc_view']);
    $user = makeParticipant();

    $this->post(route('admin.users.warn', $user), ['reason' => 'x x x x x'])->assertForbidden();
    $this->post(route('admin.users.suspend', $user), ['reason' => 'x x x x x', 'days' => 7])->assertForbidden();
});

test('moderators and guardians cannot be sanctioned from the panel', function () {
    actingAsModerator();
    $other = makeModerator('ustaz');

    $this->post(route('admin.users.suspend', $other), ['reason' => 'Uji coba sanksi', 'days' => 7])->assertForbidden();
    expect($other->fresh()->suspended_until)->toBeNull();
});

test('export downloads the filtered directory as csv', function () {
    actingAsModerator();
    makeParticipant(['name' => 'Fajar Maulana', 'gender' => 'ikhwan']);
    makeParticipant(['name' => 'Annisa Tri', 'gender' => 'akhwat']);

    $response = $this->get(route('admin.users.export', ['gender' => 'akhwat']));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('text/csv')
        ->and($response->streamedContent())->toContain('Annisa Tri')
        ->and($response->streamedContent())->not->toContain('Fajar Maulana');
});
