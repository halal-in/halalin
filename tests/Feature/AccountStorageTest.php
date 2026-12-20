<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Inertia\Testing\AssertableInertia as Assert;

test('public roles are provisioned once without demo accounts', function () {
    expect(Role::query()->orderBy('name')->pluck('name')->all())->toBe(['candidate', 'guardian'])
        ->and(User::query()->count())->toBe(0);

    expect(fn () => Role::query()->create(['name' => 'candidate']))
        ->toThrow(UniqueConstraintViolationException::class);
});

test('default seeding adds only moderator to the public roles and publishes no CVs', function () {
    $this->seed();

    expect(Role::orderBy('name')->pluck('name')->all())->toBe(['candidate', 'guardian', 'moderator']);
    $this->assertDatabaseEmpty('cv_publications');
});

test('provisioning preserves existing role IDs and legacy account access', function () {
    Role::create(['name' => 'user']);
    Role::create(['name' => 'wali']);
    $roles = Role::query()->pluck('id', 'name');
    $participant = User::factory()->create(['role_id' => $roles['user']]);
    $pendamping = User::factory()->create(['role_id' => $roles['wali']]);

    (require database_path('migrations/2026_12_16_000001_provision_public_account_roles.php'))->up();

    (require database_path('migrations/2026_12_17_000001_retire_unused_public_roles.php'))->up();

    expect(Role::query()->pluck('id', 'name')->all())->toEqual($roles->all())
        ->and($participant->refresh()->role_id)->toBe($roles['user'])
        ->and($participant->accountRole())->toBe('candidate')
        ->and($pendamping->refresh()->role_id)->toBe($roles['wali'])
        ->and($pendamping->accountRole())->toBe('guardian');
});

test('an account can persist before onboarding and defaults to KYC unverified', function () {
    $waliRole = Role::query()->where('name', 'guardian')->sole();

    $user = User::query()->create([
        'role_id' => $waliRole->getKey(),
        'name' => 'Storage Test',
        'email' => 'storage@example.test',
        'password' => 'test-password',
        'date_of_birth' => '2007-11-30',
    ])->refresh();

    expect($user->role->name)->toBe('guardian')
        ->and($user->date_of_birth)->toBeInstanceOf(CarbonImmutable::class)
        ->and($user->date_of_birth->toDateString())->toBe('2007-11-30')
        ->and($user->getRawOriginal('age'))->toBeNull()
        ->and($user->phone_number)->toBeNull()
        ->and($user->location)->toBeNull()
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->is_verified)->toBeFalse()
        ->and($user->is_blocked)->toBeFalse();
});

test('age follows the birth date when present and preserves the stored legacy age', function () {
    $user = User::factory()->create(['age' => '34'])->refresh();

    expect($user->date_of_birth)->toBeNull()
        ->and($user->age)->toBe('34');

    $user->update(['date_of_birth' => '2000-11-30']);
    $user->refresh();

    $this->travelTo(CarbonImmutable::parse('2026-11-29 16:59:59', 'UTC'), function () use ($user) {
        expect($user->age)->toBe('25');
    });
    $this->travelTo(CarbonImmutable::parse('2026-11-29 17:00:00', 'UTC'), function () use ($user) {
        expect($user->age)->toBe('26');
    });

    expect($user->getRawOriginal('age'))->toBe('34')
        ->and($user->toArray())->not->toHaveKey('date_of_birth');
});

test('private account fields are absent from shared inertia user properties', function () {
    $user = User::factory()->create(['date_of_birth' => '2000-11-30']);

    $this->actingAs($user)->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.id', $user->getKey())
            ->missing('auth.user.date_of_birth')
            ->missing('auth.user.phone_number')
            ->missing('auth.user.location')
            ->missing('auth.user.age'));
});

test('policy consent is unique per account policy and version', function () {
    [$user, $otherUser] = User::factory()->count(2)->create()->all();
    $acceptance = [
        'policy_identifier' => 'fixture-policy',
        'policy_version' => 'fixture-v1',
        'accepted_at' => '2026-11-30 10:00:00',
    ];

    $consent = $user->policyConsents()->create($acceptance)->refresh();
    $user->policyConsents()->create([...$acceptance, 'policy_version' => 'fixture-v2']);
    $user->policyConsents()->create([...$acceptance, 'policy_identifier' => 'another-fixture-policy']);
    $otherUser->policyConsents()->create($acceptance);

    expect($consent->user->is($user))->toBeTrue()
        ->and($consent->accepted_at->toDateTimeString())->toBe($acceptance['accepted_at'])
        ->and($user->policyConsents()->count())->toBe(3)
        ->and($otherUser->policyConsents()->count())->toBe(1)
        ->and(fn () => $user->policyConsents()->create($acceptance))
        ->toThrow(UniqueConstraintViolationException::class);
});

test('deleting an account cascades only its own policy consent records', function () {
    [$user, $otherUser] = User::factory()->count(2)->create()->all();
    $acceptance = [
        'policy_identifier' => 'fixture-policy',
        'policy_version' => 'fixture-v1',
        'accepted_at' => now(),
    ];
    $consent = $user->policyConsents()->create($acceptance);
    $otherConsent = $otherUser->policyConsents()->create($acceptance);

    $user->delete();

    $this->assertModelMissing($consent);
    $this->assertModelExists($otherConsent);
});
