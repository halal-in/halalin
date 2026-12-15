<?php

use App\Actions\Fortify\CreateNewUser;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\HalalinSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

function validUserInput(array $overrides = []): array
{
    $role = Role::firstOrCreate(['id' => 2], ['name' => 'candidate']);

    return array_merge([
        'role_id' => $role->id,
        'name' => 'Siti Rahma',
        'email' => 'siti@halalin.test',
        'password' => 'Rahasia123!',
        'password_confirmation' => 'Rahasia123!',
        'phone_number' => '081234567890',
        'age' => '25',
        'location' => 'Bandung',
        'gender' => 'female',
        'occupation' => 'Software Engineer',
    ], $overrides);
}

test('IT-AUTH-001: CreateNewUser membuat user baru bila semua input valid', function () {
    $input = validUserInput([
        'name' => 'Siti Rahma',
        'email' => 'siti@halalin.test',
        'password' => 'Rahasia123!',
        'password_confirmation' => 'Rahasia123!',
    ]);

    $user = (new CreateNewUser)->create($input);

    $dbUser = User::where('email', 'siti@halalin.test')->first();

    expect($dbUser)->not->toBeNull()
        ->and($dbUser->name)->toBe('Siti Rahma')
        ->and($dbUser->email)->toBe('siti@halalin.test')
        ->and($dbUser->phone_number)->toBe('081234567890')
        ->and($dbUser->location)->toBe('Bandung')
        ->and($dbUser->password)->not->toBe('Rahasia123!')
        ->and(Hash::check('Rahasia123!', $dbUser->password))->toBeTrue();
});

test('IT-AUTH-002: registrasi ditolak bila konfirmasi password tidak sama', function () {
    $input = validUserInput([
        'password' => 'Rahasia123!',
        'password_confirmation' => 'Rahasia321!',
    ]);

    expect(fn () => (new CreateNewUser)->create($input))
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

    expect(fn () => (new CreateNewUser)->create($input))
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

    $user = (new CreateNewUser)->create($input);

    expect($user)->toBeInstanceOf(User::class);
    $this->assertDatabaseHas('users', ['email' => 'siti@halalin.test']);
});

test('IT-AUTH-005: format email yang tidak valid ditolak', function () {
    $input = validUserInput([
        'email' => 'zayd-at-halalin.test',
    ]);

    expect(fn () => (new CreateNewUser)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('email');
        });
});

test('IT-AUTH-006: email yang sudah terdaftar ditolak (unique)', function () {
    $this->seed(HalalinSeeder::class);

    $initialCount = User::count();

    $input = validUserInput([
        'email' => 'zayd@halalin.test',
    ]);

    expect(fn () => (new CreateNewUser)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('email');
        });

    expect(User::count())->toBe($initialCount);
});

test('IT-AUTH-007: batas atas panjang nama (max:255) dengan 256 karakter ditolak', function () {
    $input = validUserInput([
        'name' => str_repeat('a', 256),
    ]);

    expect(fn () => (new CreateNewUser)->create($input))
        ->toThrow(function (ValidationException $e) {
            expect($e->errors())->toHaveKey('name');
        });
});

test('IT-AUTH-008: batas atas panjang nama tepat 255 karakter diterima', function () {
    $longName = str_repeat('a', 255);
    $input = validUserInput([
        'name' => $longName,
    ]);

    $user = (new CreateNewUser)->create($input);

    expect($user->name)->toBe($longName);
    $this->assertDatabaseHas('users', ['name' => $longName]);
});
