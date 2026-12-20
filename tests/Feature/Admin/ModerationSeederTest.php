<?php

use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\Role;
use App\Models\User;
use App\Models\UserReport;
use Database\Seeders\ModerationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(fn () => Storage::fake('local'));

test('the seeder creates one moderator role', function () {
    $this->seed(ModerationSeeder::class);

    expect(Role::where('is_moderator', true)->pluck('name')->all())->toBe(['moderator']);
});

test('the seeder creates demo moderators that can sign in', function () {
    $this->seed(ModerationSeeder::class);

    foreach (['sari@zawjan.id', 'ridwan@zawjan.id', 'hasan@zawjan.id', 'lina@zawjan.id'] as $email) {
        expect(User::where('email', $email)->first()?->adminPermissions())->toBe(array_keys(config('admin.permissions')));
    }

    $this->post(route('admin.login.attempt'), ['email' => 'sari@zawjan.id', 'password' => 'password'])
        ->assertRedirect(route('admin.dashboard'));
});

test('the seeder fills every panel with data', function () {
    $this->seed(ModerationSeeder::class);

    expect(User::participants()->count())->toBeGreaterThanOrEqual(30)
        ->and(KycVerification::where('status', 'pending')->count())->toBe(12)
        ->and(KycVerification::where('status', 'pending')->where('is_priority', true)->count())->toBe(4)
        ->and(UserReport::whereIn('status', UserReport::OPEN_STATUSES)->count())->toBe(5)
        ->and(Interest::whereNotNull('stage')->count())->toBeGreaterThanOrEqual(10)
        ->and(AuditLog::count())->toBeGreaterThan(0);
});

test('running the seeder twice does not duplicate data', function () {
    $this->seed(ModerationSeeder::class);
    $counts = [User::count(), KycVerification::count(), UserReport::count(), Interest::count(), Role::count()];

    $this->seed(ModerationSeeder::class);

    expect([User::count(), KycVerification::count(), UserReport::count(), Interest::count(), Role::count()])->toBe($counts);
});

test('the seeder never promotes an existing participant by email', function () {
    $user = User::factory()->participant()->create(['email' => 'sari@zawjan.id']);

    expect(fn () => $this->seed(ModerationSeeder::class))->toThrow(RuntimeException::class, 'Cannot seed moderator');
    expect($user->fresh()->isModerator())->toBeFalse();
});
