<?php

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

function attemptAdminLogin(string $email, string $password = 'password')
{
    return test()->from(route('admin.login'))
        ->post(route('admin.login.attempt'), ['email' => $email, 'password' => $password]);
}

test('guests are redirected from the admin dashboard to the admin login', function () {
    $this->get(route('admin.dashboard'))->assertRedirect(route('admin.login'));
});

test('bare /admin redirects to the dashboard', function () {
    $this->get('/admin')->assertRedirect(route('admin.dashboard'));
});

test('the admin login page renders the inertia login page', function () {
    $this->get(route('admin.login'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/login'));
});

test('demo credentials are not exposed in production', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->get(route('admin.login'))
        ->assertInertia(fn (Assert $page) => $page->where('demoCredentials', null));
});

test('a moderator logs in with the account from the users table', function () {
    $mod = makeModerator('reviewer_kyc', ['dashboard', 'kyc_view'], ['email' => 'hasan@zawjan.id']);

    attemptAdminLogin('hasan@zawjan.id')->assertRedirect(route('admin.dashboard'));

    expect(auth('admin')->id())->toBe($mod->id)
        ->and(auth('web')->check())->toBeFalse()
        ->and(AuditLog::where('action', 'auth.login')->where('actor_id', $mod->id)->exists())->toBeTrue();
});

test('email matching ignores case and surrounding spaces', function () {
    makeModerator(attrs: ['email' => 'sari@zawjan.id']);

    attemptAdminLogin('  Sari@Zawjan.ID ')->assertRedirect(route('admin.dashboard'));
});

test('a wrong password returns an error and keeps only the email', function () {
    makeModerator(attrs: ['email' => 'sari@zawjan.id']);

    attemptAdminLogin('sari@zawjan.id', 'salah')
        ->assertRedirect(route('admin.login'))
        ->assertSessionHasErrors(['email' => 'Email atau kata sandi tidak sesuai.'])
        ->assertSessionHasInput('email', 'sari@zawjan.id')
        ->assertSessionMissing('_old_input.password');

    expect(auth('admin')->check())->toBeFalse();
});

test('accounts without a moderator role cannot enter the panel', function (string $roleName) {
    User::factory()->participant()->create([
        'email' => 'biasa@zawjan.id',
        'role_id' => Role::firstOrCreate(['name' => $roleName])->id,
    ]);

    attemptAdminLogin('biasa@zawjan.id')
        ->assertSessionHasErrors(['email' => 'Akun ini tidak memiliki akses ke panel moderator.']);

    expect(auth('admin')->check())->toBeFalse();
})->with(['candidate', 'admin', 'guardian']);

test('blocked or suspended moderators cannot sign in', function (array $sanction) {
    makeModerator(attrs: array_merge(['email' => 'mod@zawjan.id'], $sanction));

    attemptAdminLogin('mod@zawjan.id')->assertSessionHasErrors('email');

    expect(auth('admin')->check())->toBeFalse()
        ->and(session('errors')->first('email'))->toContain('dinonaktifkan');
})->with([
    'blocked' => [['is_blocked' => true]],
    'suspended' => [['suspended_until' => now()->addDays(2)]],
]);

test('a signed-in moderator visiting login is sent to the dashboard', function () {
    actingAsModerator();

    $this->get(route('admin.login'))->assertRedirect(route('admin.dashboard'));
});

test('logout signs out only the admin guard', function () {
    $mod = actingAsModerator();
    $participant = makeParticipant();
    $this->actingAs($participant, 'web');

    $this->post(route('admin.logout'))->assertRedirect(route('admin.login'));

    expect(auth('admin')->check())->toBeFalse()
        ->and(AuditLog::where('action', 'auth.logout')->where('actor_id', $mod->id)->exists())->toBeTrue();
});

test('logout via GET is not allowed', function () {
    $this->get('/admin/logout')->assertStatus(405);
});

test('empty login shows indonesian validation messages', function () {
    $this->from(route('admin.login'))
        ->post(route('admin.login.attempt'), ['email' => '', 'password' => ''])
        ->assertSessionHasErrors([
            'email' => 'Email wajib diisi.',
            'password' => 'Kata sandi wajib diisi.',
        ]);
});

test('malformed email shows an indonesian validation message', function () {
    $this->from(route('admin.login'))
        ->post(route('admin.login.attempt'), ['email' => 'bukan-email', 'password' => 'x'])
        ->assertSessionHasErrors(['email' => 'Format email tidak valid.']);
});

test('too many failed logins show a form error instead of a raw 429 page', function () {
    makeModerator(attrs: ['email' => 'sari@zawjan.id']);

    foreach (range(1, 5) as $i) {
        attemptAdminLogin('sari@zawjan.id', 'salah');
    }

    attemptAdminLogin('sari@zawjan.id')
        ->assertRedirect(route('admin.login'))
        ->assertSessionHasErrors('email');

    expect(session('errors')->first('email'))->toContain('Terlalu banyak percobaan')
        ->and(auth('admin')->check())->toBeFalse();
});

test('the moderator identity, permissions and badges are shared with admin pages', function () {
    makeModerator('reviewer_kyc', ['dashboard', 'kyc_view'], ['name' => 'Hasan Basri']);
    Role::where('name', 'reviewer_kyc')->update(['label' => 'Tim Reviewer KYC & Dokumen']);
    $this->actingAs(User::where('name', 'Hasan Basri')->first(), 'admin');

    $this->get(route('admin.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('admin.name', 'Hasan Basri')
            ->where('admin.role', 'Tim Reviewer KYC & Dokumen')
            ->where('admin.permissions', ['dashboard', 'kyc_view'])
            ->where('admin.badges.kyc', 0)
            ->where('admin.badges.reports', 0));
});
