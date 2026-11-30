<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Role;
use App\Models\User;
use App\Support\RegistrationPolicies;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    private const MINIMUM_AGES = ['user' => 19, 'wali' => 18];

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, mixed>  $input
     */
    public function create(array $input): User
    {
        $policies = RegistrationPolicies::current();
        $today = CarbonImmutable::today();
        $rules = [
            ...$this->profileRules(),
            'name' => ['required', 'string', 'max:40'],
            'password' => $this->passwordRules(),
            'role' => ['required', 'string', Rule::in(array_keys(self::MINIMUM_AGES))],
            'date_of_birth' => ['bail', 'required', 'string', 'date_format:Y-m-d', 'after_or_equal:1000-01-01', 'before_or_equal:'.$today->toDateString()],
            'policies' => ['required', 'array:'.implode(',', array_keys($policies))],
        ];

        foreach ($policies as $identifier => $policy) {
            $rules["policies.{$identifier}"] = ['required', 'array:accepted,version'];
            $rules["policies.{$identifier}.accepted"] = ['required', 'accepted'];
            $rules["policies.{$identifier}.version"] = [
                'bail', 'required', 'string',
                function (string $attribute, mixed $version, Closure $fail) use ($policy): void {
                    if ($version !== $policy['version']) {
                        $fail(__('The policy version has changed. Reload the form and review the current document.'));
                    }
                },
            ];
        }

        $data = Validator::make($input, $rules)->validate();
        $minimumAge = self::MINIMUM_AGES[$data['role']];

        if (User::ageOn(CarbonImmutable::parse($data['date_of_birth']), $today) < $minimumAge) {
            throw ValidationException::withMessages([
                'date_of_birth' => __('You must be at least :age years old for this account role.', ['age' => $minimumAge]),
            ]);
        }

        return DB::transaction(function () use ($data, $policies): User {
            $role = Role::query()->where('name', $data['role'])->sole();
            $user = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role_id' => $role->getKey(),
                'date_of_birth' => $data['date_of_birth'],
                'is_verified' => false,
            ]);

            $acceptedAt = now();
            foreach ($policies as $identifier => $policy) {
                $user->policyConsents()->create([
                    'policy_identifier' => $identifier,
                    'policy_version' => $policy['version'],
                    'accepted_at' => $acceptedAt,
                ]);
            }

            return $user;
        });
    }
}
