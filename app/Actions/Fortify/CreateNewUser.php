<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, mixed>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'role_id' => ['nullable', 'exists:roles,id'],
            'password' => $this->passwordRules(),
        ])->validate();

        $defaultRoleId = Role::firstOrCreate(
            ['name' => 'candidate'],
            ['id' => 2]
        )->id;

        return User::create([
            'role_id' => $input['role_id'] ?? $defaultRoleId,
            'name' => $input['name'],
            'email' => $input['email'],
            'password' => $input['password'],
            'phone_number' => $input['phone_number'],
            'is_verified' => true,
            'age' => $input['age'],
            'location' => $input['location'],
            'is_blocked' => false,
            'gender' => $input['gender'] ?? null,
            'occupation' => $input['occupation'] ?? null,
        ]);
    }
}
