<?php

use App\Models\Role;
use App\Models\User;

beforeEach(function () {
    expect(Role::query()->orderBy('name')->pluck('name')->all())->toBe(['candidate', 'guardian'])
        ->and(User::query()->count())->toBe(0);
});

afterEach(function () {
    // The next test's initial role check must not see this row.
    Role::query()->create(['name' => 'factory-test-only']);
});

test('a default factory user uses the existing participant role and satisfies the schema', function () {
    $guardianRole = Role::query()->where('name', 'guardian')->sole();
    $originalParticipantRole = Role::query()->where('name', 'candidate')->sole();
    $originalParticipantRole->delete();
    $participantRole = Role::query()->create(['name' => 'candidate']);

    $user = User::factory()->create()->refresh();

    expect($participantRole->getKey())->not->toBe($originalParticipantRole->getKey())
        ->and($user->role_id)->toBe($participantRole->getKey())
        ->not->toBe($guardianRole->getKey())
        ->and($user->phone_number)->not->toBeEmpty()
        ->and($user->age)->toBe('19')
        ->and($user->location)->not->toBeEmpty()
        ->and($user->hasVerifiedEmail())->toBeTrue()
        ->and($user->is_verified)->toBeFalse()
        ->and($user->is_blocked)->toBeFalse()
        ->and(Role::query()->count())->toBe(2);
});

test('factory users share the provisioned role with independent email verification states', function () {
    $confirmed = User::factory()->create();
    $unconfirmed = User::factory()->unverified()->create();

    expect($confirmed->role->name)->toBe('candidate')
        ->and($unconfirmed->role_id)->toBe($confirmed->role_id)
        ->and($confirmed->hasVerifiedEmail())->toBeTrue()
        ->and($unconfirmed->hasVerifiedEmail())->toBeFalse()
        ->and($unconfirmed->is_verified)->toBeFalse()
        ->and($unconfirmed->is_blocked)->toBeFalse()
        ->and(Role::query()->count())->toBe(2)
        ->and(User::query()->count())->toBe(2);
});
