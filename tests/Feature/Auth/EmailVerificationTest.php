<?php

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Contracts\Notifications\Dispatcher;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\Mailer\Exception\TransportException;

function emailVerificationLink(User $user, bool $expired = false): string
{
    return URL::temporarySignedRoute('verification.verify', $expired ? now()->subMinute() : now()->addHour(), [
        'id' => $user->getKey(),
        'hash' => sha1($user->getEmailForVerification()),
    ]);
}

test('an unconfirmed legacy account can reach recovery and verification but not protected routes', function () {
    $user = User::factory()->unverified()->create(['is_verified' => true]);
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertRedirect();
    $this->assertAuthenticatedAs($user);
    $this->withHeader('X-Account-Context', (string) $user->id);

    foreach (['dashboard', 'chat', 'guardian.portal', 'security.edit', 'appearance.edit'] as $route) {
        $this->get(route($route))->assertRedirect(route('verification.notice'));
    }
    $this->post(route('guardian.interests.approve', ['interest' => 1]))->assertRedirect(route('verification.notice'));
    $this->delete(route('profile.destroy'), ['password' => 'password'])->assertRedirect(route('verification.notice'));
    $this->withSession(['auth.password_confirmed_at' => time()]);
    $this->post(route('two-factor.enable'))->assertRedirect(route('verification.notice'));
    $this->get(route('two-factor.recovery-codes'))->assertRedirect(route('verification.notice'));
    $this->getJson(route('dashboard'))->assertForbidden();
    $this->get(route('profile.edit'))->assertOk();
    $this->get(route('verification.notice'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('auth/verify-email'));
    expect($user->refresh()->email_verified_at)->toBeNull();

    $this->post(route('logout'))->assertRedirect();
    $this->assertGuest();
    $this->get(route('password.request'))->assertOk();
});

test('a signed link confirms only email and unlocks protected routes', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->get(emailVerificationLink($user))->assertRedirect();
    expect($user->refresh()->hasVerifiedEmail())->toBeTrue()
        ->and($user->is_verified)->toBeFalse();
    $this->get(route('dashboard'))->assertOk();
});

test('guests and other accounts cannot use a verification link', function () {
    $user = User::factory()->unverified()->create();
    $link = emailVerificationLink($user);

    $this->get($link)->assertRedirect(route('login'));
    $other = User::factory()->unverified()->create();
    $this->actingAs($other)->get($link)->assertForbidden();
    expect($user->refresh()->email_verified_at)->toBeNull()
        ->and($other->refresh()->email_verified_at)->toBeNull();
});

test('expired links and tampered signatures cannot confirm an email', function () {
    $user = User::factory()->unverified()->create();
    $this->actingAs($user)->get(emailVerificationLink($user, expired: true))->assertForbidden();
    $this->get(emailVerificationLink($user).'&tampered=true')->assertForbidden();
    expect($user->refresh()->email_verified_at)->toBeNull();
});

test('resending is authenticated, limited and unnecessary for confirmed accounts', function () {
    Notification::fake();
    $this->post(route('verification.send'))->assertRedirect(route('login'));
    $confirmed = User::factory()->create();
    $this->actingAs($confirmed)->withHeader('X-Account-Context', (string) $confirmed->id)->postJson(route('verification.send'))->assertNoContent();
    Notification::assertNothingSent();

    $user = User::factory()->unverified()->create();
    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->from(route('verification.notice'));
    for ($attempt = 0; $attempt < 6; $attempt++) {
        $this->post(route('verification.send'))->assertRedirect(route('verification.notice'))
            ->assertSessionHas('status', 'verification-link-sent');
    }
    $this->post(route('verification.send'))->assertTooManyRequests();
    Notification::assertSentToTimes($user, VerifyEmail::class, 6);
});

test('a resend delivery failure returns to the notice with a failure status', function () {
    $this->mock(Dispatcher::class)->shouldReceive('send')->once()
        ->andThrow(new TransportException('Synthetic delivery failure'));
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->post(route('verification.send'))
        ->assertRedirect(route('verification.notice'))
        ->assertSessionHas('status', 'verification-link-failed');
    expect($user->refresh()->hasVerifiedEmail())->toBeFalse();
});

test('correcting an address invalidates prior confirmation and links', function () {
    Notification::fake();
    $user = User::factory()->create();
    $oldLink = emailVerificationLink($user);

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patch(route('profile.update'), [
        'name' => $user->name, 'email' => 'updated@example.test',
    ])->assertRedirect(route('verification.notice'));
    $user->refresh();
    expect($user->email_verified_at)->toBeNull();
    $this->get(route('dashboard'))->assertRedirect(route('verification.notice'));
    $this->get($oldLink)->assertForbidden();
    $this->postJson(route('verification.send'))->assertAccepted();
    Notification::assertSentTo($user, VerifyEmail::class);
    $this->get(emailVerificationLink($user))->assertRedirect();
    expect($user->refresh()->hasVerifiedEmail())->toBeTrue();
});

test('a verification request holding the previous address cannot verify the new one', function () {
    $user = User::factory()->unverified()->create();
    $stale = $user->fresh();

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patch(route('profile.update'), [
        'name' => $user->name, 'email' => 'corrected@example.test',
    ])->assertRedirect(route('verification.notice'));

    expect($stale->markEmailAsVerified())->toBeFalse()
        ->and($user->refresh()->email_verified_at)->toBeNull();
});
