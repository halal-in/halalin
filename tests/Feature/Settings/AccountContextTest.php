<?php

use App\Models\User;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use PragmaRX\Google2FA\Google2FA;

dataset('guarded account operations', [
    'profile update' => ['PATCH', 'profile.update', ['name' => 'Changed profile', 'email' => 'different@example.test']],
    'account deletion' => ['DELETE', 'profile.destroy', ['password' => 'password']],
    'password update' => ['PUT', 'user-password.update', [
        'current_password' => 'password', 'password' => 'new-password', 'password_confirmation' => 'new-password',
    ]],
    'verification resend' => ['POST', 'verification.send', []],
    'password confirmation' => ['POST', 'password.confirm.store', ['password' => 'password']],
    '2FA enable' => ['POST', 'two-factor.enable', []],
    '2FA confirm' => ['POST', 'two-factor.confirm', ['code' => 'invalid']],
    '2FA disable' => ['DELETE', 'two-factor.disable', []],
    '2FA QR read' => ['GET', 'two-factor.qr-code', []],
    '2FA key read' => ['GET', 'two-factor.secret-key', []],
    '2FA codes read' => ['GET', 'two-factor.recovery-codes', []],
    '2FA codes regeneration' => ['POST', 'two-factor.regenerate-recovery-codes', []],
]);

test('guarded operations reject invalid account contexts without disclosing or changing either account', function (
    string $method, string $route, array $data, string $context,
) {
    Notification::fake();
    $owner = User::factory()->unverified()->create()->refresh();
    $active = User::factory()->create([
        'is_verified' => true,
        'two_factor_secret' => encrypt(app(TwoFactorAuthenticationProvider::class)->generateSecretKey()),
        'two_factor_recovery_codes' => encrypt(json_encode(['synthetic-recovery-code'], JSON_THROW_ON_ERROR)),
        'two_factor_confirmed_at' => now(),
    ])->refresh();
    $ownerBefore = $owner->getAttributes();
    $activeBefore = $active->getAttributes();
    $activeId = (string) $active->id;
    $confirmedAt = now()->subMinute()->timestamp;
    $value = match ($context) {
        'missing' => null,
        'malformed' => '0'.$activeId,
        'joined' => $activeId.', '.$activeId,
        'duplicate' => [$activeId, $activeId],
        'mismatched' => (string) $owner->id,
    };
    $headers = $value === null ? [] : ['X-Account-Context' => $value];

    $response = $this->actingAs($active)->withSession(['auth.password_confirmed_at' => $confirmedAt])
        ->json($method, route($route), $data, $headers);

    $response->assertConflict()
        ->assertExactJson(['code' => 'account_context_changed'])
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeaderMissing('X-Inertia-Location')
        ->assertHeaderMissing('Location')
        ->assertSessionHas('auth.password_confirmed_at', $confirmedAt)
        ->assertSessionHasNoErrors();
    expect($owner->refresh()->getAttributes())->toBe($ownerBefore)
        ->and($active->refresh()->getAttributes())->toBe($activeBefore);
    Notification::assertNothingSent();
})->with('guarded account operations')->with(['missing', 'malformed', 'joined', 'duplicate', 'mismatched']);

test('an unverified email correction or resend cannot act through a different account', function () {
    Notification::fake();
    $owner = User::factory()->unverified()->create()->refresh();
    $active = User::factory()->create(['is_verified' => true])->refresh();
    $ownerBefore = $owner->getAttributes();
    $activeBefore = $active->getAttributes();
    $this->actingAs($owner)->get(route('profile.edit'))->assertInertia(fn ($page) => $page->where('profile', null));

    $headers = ['X-Account-Context' => (string) $owner->id, 'X-Inertia' => 'true'];
    $this->actingAs($active)->patch(route('profile.update'), ['email' => 'correction@example.test'], $headers)
        ->assertConflict()->assertExactJson(['code' => 'account_context_changed'])->assertHeaderMissing('X-Inertia');
    expect($owner->refresh()->getAttributes())->toBe($ownerBefore)
        ->and($active->refresh()->getAttributes())->toBe($activeBefore);

    $unverified = User::factory()->unverified()->create();
    $this->actingAs($unverified)->post(route('verification.send'), [], $headers)->assertConflict();
    Notification::assertNothingSent();
});

test('a stale password confirmation cannot open a confirmation window for a shared password', function () {
    $owner = User::factory()->create();
    $active = User::factory()->create();
    $this->actingAs($active)->withSession(['url.intended' => route('security.edit')]);

    $this->post(route('password.confirm.store'), ['password' => 'password'], ['X-Account-Context' => (string) $owner->id])
        ->assertConflict()->assertSessionMissing('auth.password_confirmed_at')
        ->assertSessionHas('url.intended', route('security.edit'));
    $this->get(route('security.edit'))->assertRedirect(route('password.confirm'));
    $this->post(route('password.confirm.store'), ['password' => 'password'], ['X-Account-Context' => (string) $active->id])
        ->assertRedirect(route('security.edit'))->assertSessionHas('auth.password_confirmed_at');
});

test('the account guard runs before the Fortify password challenge and preserves it for the matching account', function () {
    $active = User::factory()->create();
    $this->actingAs($active);
    foreach (['two-factor.qr-code', 'two-factor.secret-key', 'two-factor.recovery-codes'] as $route) {
        $this->get(route($route))->assertConflict()->assertSessionMissing('url.intended');
        $this->get(route($route), ['X-Account-Context' => (string) $active->id])->assertRedirect(route('password.confirm'));
        $this->withSession(['url.intended' => null]);
    }
});

test('the matching account can complete the Fortify setup, read and rotate its codes, and disable 2FA', function () {
    $owner = User::factory()->create();
    $active = User::factory()->create();
    $this->actingAs($active)->withSession(['auth.password_confirmed_at' => time()]);
    $headers = ['X-Account-Context' => (string) $active->id];

    $this->postJson(route('two-factor.enable'), [], ['X-Account-Context' => (string) $owner->id])->assertConflict();
    expect($active->refresh()->two_factor_secret)->toBeNull();
    $this->postJson(route('two-factor.enable'), [], $headers)->assertOk();
    $active->refresh();
    $secret = decrypt($active->two_factor_secret);
    $this->getJson(route('two-factor.qr-code'), $headers)->assertOk()->assertJsonStructure(['svg', 'url'])
        ->assertHeader('Cache-Control', 'no-store, private');
    $this->getJson(route('two-factor.secret-key'), $headers)->assertOk()->assertExactJson(['secretKey' => $secret])
        ->assertHeader('Cache-Control', 'no-store, private');

    $this->postJson(route('two-factor.confirm'), ['code' => (new Google2FA)->getCurrentOtp($secret)], $headers)->assertOk();
    expect($active->refresh()->two_factor_confirmed_at)->not->toBeNull();
    $oldCodes = $active->recoveryCodes();
    $this->getJson(route('two-factor.recovery-codes'), $headers)->assertOk()->assertExactJson($oldCodes)
        ->assertHeader('Cache-Control', 'no-store, private');
    $this->postJson(route('two-factor.regenerate-recovery-codes'), [], $headers)->assertOk();
    $newCodes = $active->refresh()->recoveryCodes();
    expect($newCodes)->not->toBe($oldCodes);
    $this->getJson(route('two-factor.recovery-codes'), $headers)->assertOk()->assertExactJson($newCodes);
    $this->deleteJson(route('two-factor.disable'), [], $headers)->assertOk();
    expect($active->refresh()->two_factor_secret)->toBeNull()
        ->and($active->two_factor_recovery_codes)->toBeNull()
        ->and($active->two_factor_confirmed_at)->toBeNull()
        ->and($owner->refresh()->two_factor_secret)->toBeNull();
});
