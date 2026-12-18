<?php

use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('login advertises registration only when policies are available', function () {
    $this->skipUnlessFortifyHas(Features::registration());

    config(['registration.policies' => []]);
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
        ->component('auth/login')
        ->where('canRegister', false));

    config(['registration.policies' => array_fill_keys(
        ['terms_of_service', 'privacy_policy', 'taaruf_acknowledgement'],
        ['version' => 'test-version', 'url' => 'https://example.test/policy', 'status' => 'approved'],
    )]);
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
        ->component('auth/login')
        ->where('canRegister', true));
});

test('incomplete candidates land on onboarding after login', function () {
    $user = User::factory()->candidate()->create();

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('onboarding', absolute: false));
});

test('completed guardians land on guardian portal and incomplete guardians land on onboarding after login', function () {
    $complete = User::factory()->guardian()->create([
        'date_of_birth' => now()->subYears(35)->toDateString(),
        'phone_number' => '081234567890',
        'location' => 'Bandung',
    ]);

    $this->post(route('login.store'), [
        'email' => $complete->email,
        'password' => 'password',
    ])->assertRedirect(route('guardian.portal', absolute: false));

    $this->post(route('logout'));

    $incomplete = User::factory()->guardian()->create([
        'date_of_birth' => null,
        'phone_number' => null,
        'location' => null,
    ]);

    $this->post(route('login.store'), [
        'email' => $incomplete->email,
        'password' => 'password',
    ])->assertRedirect(route('onboarding', absolute: false));
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('users can logout and the next Inertia page clears history', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));
    $this->assertGuest();

    $this->withCookie(config('session.cookie'), session()->getId());
    $this->get(route('home'))->assertOk()->assertViewHas('page.clearHistory', true);
    $this->get(route('home'))->assertOk()->assertViewMissing('page.clearHistory');
});

test('JSON logout retains its no-content response and queues the history clear', function () {
    $this->actingAs(User::factory()->create())->postJson(route('logout'))->assertNoContent();
    $this->assertGuest();

    $this->withCookie(config('session.cookie'), session()->getId());
    $this->get(route('home'))->assertOk()->assertViewHas('page.clearHistory', true);
});

test('users are rate limited', function () {
    $user = User::factory()->create();

    RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});

test('login consumes intended pages only for the appropriate account', function ($role, $intended, $destination) {
    $user = User::factory()->{$role}()->create();
    $url = $intended === 'external' ? 'https://example.test/guardian/portal' : route($intended);
    $this->withSession(['url.intended' => $url])->post(route('login.store'), [
        'email' => $user->email, 'password' => 'password',
    ])->assertRedirect(route($destination))->assertSessionMissing('url.intended');
})->with([
    ['candidate', 'profile.edit', 'profile.edit'],
    ['candidate', 'guardian.portal', 'onboarding'],
    ['candidate', 'directory.index', 'onboarding'],
    ['guardian', 'directory.index', 'onboarding'],
    ['guardian', 'external', 'onboarding'],
    ['guardian', 'taaruf.index', 'onboarding'],
    ['guardian', 'brandykeun.kyc.show', 'brandykeun.kyc.show'],
    ['candidate', 'brandykeun.privacy.index', 'brandykeun.privacy.index'],
    ['candidate', 'brandykeun.safety.index', 'brandykeun.safety.index'],
    ['guardian', 'pendamping.invitation.entry', 'pendamping.invitation.entry'],
]);

test('two-factor completion uses the same onboarding decision', function () {
    $user = User::factory()->candidate()->withTwoFactor()->create();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('two-factor.login'));
    $this->post(route('two-factor.login.store'), ['recovery_code' => 'recovery-code-1'])
        ->assertRedirect(route('onboarding'));
    $this->assertAuthenticatedAs($user);
});
