<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

test('a moderator only opens the pages their role is granted', function () {
    actingAsModerator('reviewer_kyc', ['dashboard', 'kyc_view', 'kyc_decide']);

    $this->get(route('admin.dashboard'))->assertOk();
    $this->get(route('admin.users'))->assertOk();
    $this->get(route('admin.kyc'))->assertOk();
    $this->get(route('admin.reports'))->assertForbidden();
    $this->get(route('admin.access'))->assertForbidden();
});

test('a role without the dashboard permission cannot open the dashboard', function () {
    actingAsModerator('tim_aduan', ['reports']);

    $this->get(route('admin.dashboard'))->assertForbidden();
    $this->get(route('admin.reports'))->assertOk();
});

test('super admin opens every page without matrix rows', function () {
    actingAsModerator('super_admin', []);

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
