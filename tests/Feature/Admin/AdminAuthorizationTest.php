<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

test('every moderator can open all panel pages without matrix rows', function () {
    actingAsModerator();

    foreach (['admin.dashboard', 'admin.users', 'admin.kyc', 'admin.reports', 'admin.access'] as $route) {
        $this->get(route($route))->assertOk();
    }
});

test('a moderator session is not a participant session', function () {
    // Sign in through the real form: actingAs() would switch the default guard.
    makeModerator(attrs: ['email' => 'sari@zawjan.id']);
    $this->post(route('admin.login.attempt'), ['email' => 'sari@zawjan.id', 'password' => 'password'])
        ->assertRedirect(route('admin.dashboard'));

    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

test('a participant session cannot open the moderator panel', function () {
    $this->actingAs(makeParticipant(), 'web');

    $this->get(route('admin.dashboard'))->assertRedirect(route('admin.login'));
});
