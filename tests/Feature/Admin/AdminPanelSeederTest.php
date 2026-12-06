<?php

use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\Role;
use App\Models\User;
use App\Models\UserReport;
use Database\Seeders\AdminPanelSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('the seeder creates the four moderator roles with their default permissions', function () {
    $this->seed(AdminPanelSeeder::class);

    $roles = Role::where('is_moderator', true)->pluck('name')->sort()->values()->all();
    expect($roles)->toBe(['reviewer_kyc', 'super_admin', 'tim_aduan', 'ustaz'])
        ->and(Role::where('name', 'reviewer_kyc')->first()->permissions->pluck('permission')->sort()->values()->all())
        ->toBe(['dashboard', 'kyc_decide', 'kyc_view']);
});

test('the seeder creates demo moderators that can sign in', function () {
    $this->seed(AdminPanelSeeder::class);

    foreach (['sari@zawjan.id', 'ridwan@zawjan.id', 'hasan@zawjan.id', 'lina@zawjan.id'] as $email) {
        expect(User::where('email', $email)->first()?->isModerator())->toBeTrue();
    }

    $this->post(route('admin.login.attempt'), ['email' => 'sari@zawjan.id', 'password' => 'password'])
        ->assertRedirect(route('admin.dashboard'));
});

test('the seeder fills every panel with data', function () {
    $this->seed(AdminPanelSeeder::class);

    expect(User::participants()->count())->toBeGreaterThanOrEqual(30)
        ->and(KycVerification::where('status', 'pending')->count())->toBe(12)
        ->and(KycVerification::where('status', 'pending')->where('is_priority', true)->count())->toBe(4)
        ->and(UserReport::whereIn('status', UserReport::OPEN_STATUSES)->count())->toBe(5)
        ->and(Interest::whereNotNull('stage')->count())->toBeGreaterThanOrEqual(10)
        ->and(AuditLog::count())->toBeGreaterThan(0);
});

test('running the seeder twice does not duplicate data', function () {
    $this->seed(AdminPanelSeeder::class);
    $counts = [User::count(), KycVerification::count(), UserReport::count(), Interest::count(), Role::count()];

    $this->seed(AdminPanelSeeder::class);

    expect([User::count(), KycVerification::count(), UserReport::count(), Interest::count(), Role::count()])->toBe($counts);
});

test('a moderator-edited matrix is not overwritten by re-seeding', function () {
    $this->seed(AdminPanelSeeder::class);
    $role = Role::where('name', 'ustaz')->first();
    $role->permissions()->delete();
    $role->permissions()->create(['permission' => 'reports']);

    $this->seed(AdminPanelSeeder::class);

    expect($role->fresh()->permissions->pluck('permission')->all())->toBe(['reports']);
});
