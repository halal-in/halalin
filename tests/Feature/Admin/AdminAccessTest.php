<?php

use Database\Seeders\AdminPanelSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed(AdminPanelSeeder::class);
});

test('the panel shows one read-only moderator role and keeps the audit trail', function () {
    actingAsModerator();

    $this->get(route('admin.access'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/access')
        ->has('roles', 1)
        ->where('roles.0.key', 'moderator')
        ->where('roles.0.accounts', 5)
        ->has('permissions', count(config('admin.permissions')))
        ->where('permissions.0.grants', ['moderator'])
        ->has('auditTrail', 3));

    $this->put('/admin/hak-akses/matriks', ['grants' => []])->assertNotFound();
});
