<?php

namespace Database\Factories;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $gender = fake()->randomElement(['male', 'female']);

        return [
            'role_id' => fn () => Role::firstOrCreate(['name' => 'candidate'])->getKey(),
            'name' => fake()->name($gender),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'phone_number' => fake()->unique()->numerify('08##########'),
            'is_verified' => true,
            'age' => (string) fake()->numberBetween(20, 40),
            'location' => fake()->city(),
            'is_blocked' => false,
            'gender' => $gender,
            'occupation' => fake()->randomElement(['Guru', 'Dokter Umum', 'Pengusaha', 'Software Engineer', 'Desainer']),
            'remember_token' => Str::random(10),
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the model has two-factor authentication configured.
     */
    public function withTwoFactor(): static
    {
        return $this->state(fn (array $attributes) => [
            'two_factor_secret' => encrypt('secret'),
            'two_factor_recovery_codes' => encrypt(json_encode(['recovery-code-1'])),
            'two_factor_confirmed_at' => now(),
        ]);
    }

    /**
     * Indicate that the user is a ta'aruf candidate.
     */
    public function candidate(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => fn () => Role::firstOrCreate(['name' => 'candidate'])->getKey(),
        ]);
    }

    /**
     * Indicate that the user is a guardian (wali).
     */
    public function guardian(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => fn () => Role::firstOrCreate(['name' => 'guardian'])->getKey(),
            'age' => (string) fake()->numberBetween(45, 70),
        ]);
    }

    /**
     * Indicate that the user is male.
     */
    public function male(): static
    {
        return $this->state(fn (array $attributes) => ['gender' => 'male']);
    }

    /**
     * Indicate that the user is female.
     */
    public function female(): static
    {
        return $this->state(fn (array $attributes) => ['gender' => 'female']);
    }

    /** A ta'aruf participant (role `candidate`) with the profile columns the app requires. */
    public function participant(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => Role::firstOrCreate(['name' => 'candidate'])->id,
            'phone_number' => '08'.fake()->numerify('##########'),
            'is_verified' => true,
            'age' => (string) fake()->numberBetween(21, 35),
            'location' => fake()->city(),
            'gender' => fake()->randomElement(['male', 'female']),
        ]);
    }

    /** A moderator panel account. `$role` is one of super_admin, ustaz, reviewer_kyc, tim_aduan. */
    public function moderator(string $role = 'super_admin'): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => Role::updateOrCreate(['name' => $role], ['is_moderator' => true])->id,
            'phone_number' => '08'.fake()->numerify('##########'),
            'is_verified' => true,
            'age' => (string) fake()->numberBetween(28, 50),
            'location' => fake()->city(),
        ]);
    }
}
