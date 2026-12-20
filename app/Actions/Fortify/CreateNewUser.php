<?php

namespace App\Actions\Fortify;

use App\Actions\RedeemPendampingInvitation;
use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Role;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use App\Support\RegistrationPolicies;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;
use SensitiveParameter;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    private const INVITATION_UNAVAILABLE = 'Kode undangan tidak dapat digunakan untuk email ini. Periksa kembali undangan Anda.';

    public function __construct(private readonly RedeemPendampingInvitation $redemption) {}

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, mixed>  $input
     */
    public function create(#[SensitiveParameter] array $input): User
    {
        $policies = RegistrationPolicies::current();
        $invited = PendampingInvitationCredentials::isSupplied($input['invitation_code'] ?? null);
        $today = User::ageCalendarDate();
        $rules = [
            ...$this->profileRules(),
            'gender' => ['sometimes', 'required', 'string', Rule::in(['male', 'female'])],
            'password' => $this->passwordRules(),
            'role' => ['required', 'string', Rule::in(array_keys(User::MINIMUM_AGES_BY_ROLE))],
            'date_of_birth' => $this->dateOfBirthRules($today),
            'policies' => ['required', 'array:'.implode(',', array_keys($policies))],
        ];

        if ($invited) {
            $input['role'] = 'guardian';
            $rules['email'] = $this->emailFormatRules();
            $rules['invitation_code'] = PendampingInvitationCredentials::CODE_RULES;
        }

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
        $minimumAge = User::MINIMUM_AGES_BY_ROLE[$data['role']];

        if (User::ageOn(CarbonImmutable::parse($data['date_of_birth']), $today) < $minimumAge) {
            throw ValidationException::withMessages([
                'date_of_birth' => __('You must be at least :age years old for this account role.', ['age' => $minimumAge]),
            ]);
        }

        if ($invited && (
            ! $this->redemption->canRegister($data['invitation_code'], $data['email'])
            || Validator::make($data, ['email' => Rule::unique(User::class)])->fails()
        )) {
            throw ValidationException::withMessages(['invitation_code' => self::INVITATION_UNAVAILABLE]);
        }

        return DB::transaction(function () use ($data, $invited, $policies): User {
            $role = Role::query()->where('name', $data['role'])->sole();
            try {
                $user = User::query()->create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'gender' => $data['gender'] ?? null,
                    'password' => $data['password'],
                    'role_id' => $role->getKey(),
                    'date_of_birth' => $data['date_of_birth'],
                    'is_verified' => false,
                ]);
            } catch (UniqueConstraintViolationException $exception) {
                if (! $invited) {
                    throw $exception;
                }

                throw ValidationException::withMessages(['invitation_code' => self::INVITATION_UNAVAILABLE]);
            }

            if (config('team_testing.auto_verify_email')) {
                $user->forceFill(['email_verified_at' => now()])->save();
            }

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
