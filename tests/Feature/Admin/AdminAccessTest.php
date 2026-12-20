<?php

use Database\Seeders\ModerationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => Storage::fake('local'));

beforeEach(function () {
    $this->withoutVite();
    $this->seed(ModerationSeeder::class);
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
        ->has('auditTrail', 6));

    $this->put('/admin/hak-akses/matriks', ['grants' => []])->assertNotFound();
});
