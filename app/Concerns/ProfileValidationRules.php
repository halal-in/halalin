<?php

namespace App\Concerns;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

trait ProfileValidationRules
{
    /**
     * Get the validation rules used to validate user profiles.
     *
     * @return array<string, array<int, ValidationRule|array<mixed>|string>>
     */
    protected function profileRules(?int $userId = null): array
    {
        return [
            'name' => $this->nameRules(),
            'email' => $this->emailRules($userId),
            'phone_number' => $this->phoneNumberRules(),
            'age' => $this->ageRules(),
            'location' => $this->locationRules(),
            'gender' => $this->genderRules(),
            'occupation' => $this->occupationRules(),
        ];
    }

    /**
     * Get the validation rules used to validate user names.
     *
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function nameRules(): array
    {
        return ['required', 'string', 'max:40'];
    }

    /**
     * Get the validation rules used to validate user emails.
     *
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function emailRules(?int $userId = null): array
    {
        return [
            ...$this->emailFormatRules(),
            $userId === null
                ? Rule::unique(User::class)
                : Rule::unique(User::class)->ignore($userId),
        ];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function phoneNumberRules(): array
    {
        return ['required', 'string', 'max:15'];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function ageRules(): array
    {
        return ['required', 'string', 'max:2'];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function locationRules(): array
    {
        return ['required', 'string'];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function genderRules(): array
    {
        return ['nullable', 'string', 'in:male,female'];
    }

    /**
     * @return array<int, ValidationRule|array<mixed>|string>
     */
    protected function occupationRules(): array
    {
        return ['nullable', 'string', 'max:255'];
    }

    /**
     * @return list<string>
     */
    protected function emailFormatRules(): array
    {
        return ['required', 'string', 'email', 'max:255'];
    }

    /**
     * @return list<string>
     */
    protected function dateOfBirthRules(CarbonImmutable $today): array
    {
        return ['bail', 'required', 'string', 'date_format:Y-m-d', 'after_or_equal:1000-01-01', 'before_or_equal:'.$today->toDateString()];
    }
}
