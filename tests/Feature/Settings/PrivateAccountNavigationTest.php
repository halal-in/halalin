<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Fortify\Fortify;

beforeEach(function () {
    $this->withoutVite();
    $this->withCookie(config('session.cookie'), session()->getId());

    $this->inertiaHeaders = [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()) ?? '',
        'X-Requested-With' => 'XMLHttpRequest',
        'Accept' => 'text/html, application/xhtml+xml',
    ];
});

test('password confirmation without a referrer stays on the form until the password is correct', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id);
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('security.edit'), $this->inertiaHeaders)->assertRedirect(route('password.confirm'));
    $this->get(route('password.confirm'), $this->inertiaHeaders)->assertOk();

    $this->post(route('password.confirm.store'), ['password' => 'wrong-password'], $this->inertiaHeaders)
        ->assertRedirect(route('password.confirm'))
        ->assertSessionHasErrors('password');
    $this->get(route('password.confirm'), $this->inertiaHeaders)
        ->assertJsonStructure(['props' => ['errors' => ['password']]]);

    $this->post(route('password.confirm.store'), ['password' => 'password'], $this->inertiaHeaders)
        ->assertRedirect(route('security.edit'));
    $this->get(route('security.edit'), $this->inertiaHeaders)->assertOk();
});

test('password updates without a referrer return to security with validation or success feedback', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->withSession(['auth.password_confirmed_at' => time()]);
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('security.edit'), $this->inertiaHeaders)->assertOk();

    $password = ['password' => 'new-password', 'password_confirmation' => 'new-password'];
    $this->put(route('user-password.update'), $password + ['current_password' => 'wrong-password'], $this->inertiaHeaders)
        ->assertRedirect(route('security.edit'))
        ->assertSessionHasErrors('current_password');
    $this->get(route('security.edit'), $this->inertiaHeaders)
        ->assertJsonPath('props.errors.current_password', 'Kata sandi saat ini salah.');

    $this->put(route('user-password.update'), $password + ['current_password' => 'password'], $this->inertiaHeaders)
        ->assertRedirect(route('security.edit'));
    $this->get(route('security.edit'), $this->inertiaHeaders)
        ->assertJsonPath('flash.toast.message', 'Kata sandi berhasil diperbarui.');
    expect(Hash::check('new-password', $user->refresh()->password))->toBeTrue();
});

test('two factor setup without a referrer returns to security and rejects invalid confirmation', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->withSession(['auth.password_confirmed_at' => time()]);
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('security.edit'), $this->inertiaHeaders)->assertOk();

    $this->post(route('two-factor.enable'), [], $this->inertiaHeaders)
        ->assertRedirect(route('security.edit'))
        ->assertSessionHas('status', Fortify::TWO_FACTOR_AUTHENTICATION_ENABLED);
    $this->get(route('security.edit'), $this->inertiaHeaders)
        ->assertJsonPath('props.twoFactorEnabled', false);

    $this->post(route('two-factor.confirm'), ['code' => 'invalid'], $this->inertiaHeaders)
        ->assertRedirect(route('security.edit'))
        ->assertSessionHasErrorsIn('confirmTwoFactorAuthentication', 'code');
    expect($user->refresh()->two_factor_secret)->not->toBeNull()
        ->and($user->two_factor_confirmed_at)->toBeNull();
});

test('background reads leave profile as the validation redirect after leaving invitation management', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id);
    $this->get(route('pendamping.manage'))->assertOk();
    $jsonHeaders = [
        'Accept' => 'application/json',
        'X-Requested-With' => 'XMLHttpRequest',
    ];
    $invitationHeaders = $jsonHeaders + ['X-Pendamping-Redemption-Account' => (string) $user->id];
    $this->get(route('pendamping.invitation.show'), $invitationHeaders)->assertOk();

    $this->get(route('profile.edit'), $this->inertiaHeaders)->assertOk();
    $this->get(route('pendamping.invitation.show'), $invitationHeaders)->assertOk();
    $this->get(route('cv.edit'), $jsonHeaders + ['X-CV-Editor-Owner' => (string) $user->id])->assertOk();
    $this->get(route('profile.edit', ['background' => 'partial']), $this->inertiaHeaders + [
        'X-Inertia-Partial-Component' => 'settings/profile',
        'X-Inertia-Partial-Data' => 'auth',
    ])->assertOk();
    $this->get(route('appearance.edit'), $this->inertiaHeaders + ['Purpose' => 'prefetch'])->assertOk();

    $this->patch(route('profile.update'), [
        'name' => $user->name,
        'email' => $user->email,
        'phone_number' => 'invalid',
    ], $this->inertiaHeaders)
        ->assertRedirect(route('profile.edit'))
        ->assertSessionHasErrors('phone_number');
    $this->get(route('profile.edit'), $this->inertiaHeaders)
        ->assertJsonPath('props.errors.phone_number', 'Masukkan 7 hingga 15 digit. Tanda + boleh ditambahkan di awal.');
});

test('private account pages encrypt history and disallow caching and referrers', function (string $routeName, bool $verified) {
    $factory = User::factory();
    $url = route($routeName);
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs(($verified ? $factory : $factory->unverified())->create())
        ->withSession(['auth.password_confirmed_at' => time()]);

    $this->get($url)->assertOk()
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer');
    $this->get($url, $this->inertiaHeaders)->assertOk()
        ->assertJsonPath('encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer');
})->with([
    'security' => ['security.edit', true],
    'appearance' => ['appearance.edit', true],
    'email verification' => ['verification.notice', false],
    'password confirmation' => ['password.confirm', true],
]);
