<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

test('a participant without sanctions logs in to the app as usual', function () {
    makeParticipant(['email' => 'aisyah@zawjan.test']);

    $this->post(route('login.store'), ['email' => 'aisyah@zawjan.test', 'password' => 'password']);

    expect(auth('web')->check())->toBeTrue();
});

test('a banned participant is refused at login', function () {
    makeParticipant(['email' => 'aisyah@zawjan.test', 'is_blocked' => true]);

    $this->from(route('login'))
        ->post(route('login.store'), ['email' => 'aisyah@zawjan.test', 'password' => 'password'])
        ->assertSessionHasErrors('email');

    expect(auth('web')->check())->toBeFalse()
        ->and(session('errors')->first('email'))->toContain('diblokir');
});

test('a suspended participant is refused at login with the end date', function () {
    makeParticipant(['email' => 'aisyah@zawjan.test', 'suspended_until' => now()->addDays(7)]);

    $this->from(route('login'))
        ->post(route('login.store'), ['email' => 'aisyah@zawjan.test', 'password' => 'password'])
        ->assertSessionHasErrors('email');

    expect(auth('web')->check())->toBeFalse()
        ->and(session('errors')->first('email'))->toContain('ditangguhkan sampai');
});

test('a participant who gets sanctioned while signed in is signed out on the next request', function (array $sanction) {
    $user = makeParticipant();
    $this->actingAs($user, 'web');
    $this->get(route('dashboard'))->assertOk();

    $user->update($sanction);

    $this->get(route('dashboard'))->assertRedirect(route('login'));
    expect(auth('web')->check())->toBeFalse();
})->with([
    'banned' => [fn () => ['is_blocked' => true]],
    'suspended' => [fn () => ['suspended_until' => now()->addDays(7)]],
]);

test('an expired suspension no longer blocks the participant', function () {
    $user = makeParticipant(['suspended_until' => now()->subMinute()]);
    $this->actingAs($user, 'web');

    $this->get(route('dashboard'))->assertOk();
});
