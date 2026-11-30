<?php

use App\Models\Role;
use App\Models\User;

beforeEach(function () {
    expect(Role::query()->count())->toBe(0)
        ->and(User::query()->count())->toBe(0);
});

test('a default factory user uses the existing participant role and satisfies the schema', function () {
    $guardianRole = Role::query()->create(['name' => 'wali']);
    $participantRole = Role::query()->create(['name' => 'user']);

    $user = User::factory()->create()->refresh();

    expect($user->role_id)->toBe($participantRole->id)
        ->not->toBe($guardianRole->id)
        ->and($user->phone_number)->not->toBeEmpty()
        ->and($user->age)->toBe('19')
        ->and($user->location)->not->toBeEmpty()
        ->and($user->hasVerifiedEmail())->toBeTrue()
        ->and($user->is_verified)->toBeFalse()
        ->and($user->is_blocked)->toBeFalse()
        ->and(Role::query()->count())->toBe(2);
});

test('factory users share a test-created role with independent email verification states', function () {
    $confirmed = User::factory()->create();
    $unconfirmed = User::factory()->unverified()->create();

    expect($confirmed->role->name)->toBe('user')
        ->and($unconfirmed->role_id)->toBe($confirmed->role_id)
        ->and($confirmed->hasVerifiedEmail())->toBeTrue()
        ->and($unconfirmed->hasVerifiedEmail())->toBeFalse()
        ->and($unconfirmed->is_verified)->toBeFalse()
        ->and($unconfirmed->is_blocked)->toBeFalse()
        ->and(Role::query()->count())->toBe(1)
        ->and(User::query()->count())->toBe(2);
});
