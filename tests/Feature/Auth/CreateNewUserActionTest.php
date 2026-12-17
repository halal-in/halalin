<?php

use App\Actions\Fortify\CreateNewUser;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    config(['registration.policies' => array_fill_keys(
        ['terms_of_service', 'privacy_policy', 'taaruf_acknowledgement'],
        ['version' => 'test-v1', 'url' => 'https://example.test/policy', 'status' => 'draft'],
    )]);
});

function validUserInput(array $overrides = []): array
{
    return array_merge([
        'role' => 'candidate',
        'name' => 'Siti Rahma',
        'email' => 'siti@halalin.test',
        'password' => 'Rahasia123!',
        'password_confirmation' => 'Rahasia123!',
        'date_of_birth' => '2000-01-01',
        'policies' => array_fill_keys(
            ['terms_of_service', 'privacy_policy', 'taaruf_acknowledgement'],
            ['accepted' => true, 'version' => 'test-v1'],
        ),
    ], $overrides);
}

test('IT-AUTH-001: CreateNewUser membuat user baru bila semua input valid', function () {
    $user = app(CreateNewUser::class)->create(validUserInput());
    $dbUser = $user->fresh();

    expect($dbUser)->not->toBeNull()
        ->and($dbUser->name)->toBe('Siti Rahma')
        ->and($dbUser->email)->toBe('siti@halalin.test')
        ->and($dbUser->role->name)->toBe('candidate')
        ->and($dbUser->date_of_birth->toDateString())->toBe('2000-01-01')
        ->and($dbUser->getRawOriginal('age'))->toBeNull()
        ->and($dbUser->phone_number)->toBeNull()
        ->and($dbUser->location)->toBeNull()
        ->and($dbUser->policyConsents()->count())->toBe(3)
        ->and($dbUser->password)->not->toBe('Rahasia123!')
        ->and(Hash::check('Rahasia123!', $dbUser->password))->toBeTrue();
});

test('IT-AUTH-002: registrasi ditolak bila konfirmasi password tidak sama', function () {
    $input = validUserInput([
        'password' => 'Rahasia123!',
        'password_confirmation' => 'Rahasia321!',
    ]);

    expect(fn () => app(CreateNewUser::class)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('password');
        });

    $this->assertDatabaseMissing('users', ['email' => 'siti@halalin.test']);
});

test('IT-AUTH-003: menguji batas bawah panjang password dengan 7 karakter', function () {
    $input = validUserInput([
        'password' => 'Abc123!',
        'password_confirmation' => 'Abc123!',
    ]);

    expect(fn () => app(CreateNewUser::class)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('password');
        });

    $this->assertDatabaseMissing('users', ['email' => 'siti@halalin.test']);
});

test('IT-AUTH-004: menguji batas bawah panjang password tepat 8 karakter', function () {
    $input = validUserInput([
        'password' => 'Abcd123!',
        'password_confirmation' => 'Abcd123!',
    ]);

    $user = app(CreateNewUser::class)->create($input);

    expect($user)->toBeInstanceOf(User::class);
    $this->assertDatabaseHas('users', ['email' => 'siti@halalin.test']);
});

test('IT-AUTH-005: format email yang tidak valid ditolak', function () {
    $input = validUserInput([
        'email' => 'zayd-at-halalin.test',
    ]);

    expect(fn () => app(CreateNewUser::class)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('email');
        });
});

test('IT-AUTH-006: email yang sudah terdaftar ditolak (unique)', function () {
    User::factory()->create(['email' => 'zayd@halalin.test']);

    $initialCount = User::count();

    $input = validUserInput([
        'email' => 'zayd@halalin.test',
    ]);

    expect(fn () => app(CreateNewUser::class)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('email');
        });

    expect(User::count())->toBe($initialCount);
});

test('IT-AUTH-007: batas atas panjang nama (max:40) dengan 41 karakter ditolak', function () {
    $input = validUserInput([
        'name' => str_repeat('a', 41),
    ]);

    expect(fn () => app(CreateNewUser::class)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('name');
        });
});

test('IT-AUTH-008: batas atas panjang nama tepat 40 karakter diterima', function () {
    $longName = str_repeat('a', 40);
    $input = validUserInput([
        'name' => $longName,
    ]);

    $user = app(CreateNewUser::class)->create($input);

    expect($user->name)->toBe($longName);
    $this->assertDatabaseHas('users', ['name' => $longName]);
});
