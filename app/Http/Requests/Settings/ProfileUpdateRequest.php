<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    protected function prepareForValidation(): void
    {
        $email = $this->input('email');
        if (is_string($email) && $email !== $this->user()->email) {
            $this->merge(['email' => Str::lower($email)]);
        }

        $phone = $this->input('phone_number');
        if (is_string($phone) && mb_strlen($phone) <= 40) {
            $this->merge(['phone_number' => str_replace([' ', '(', ')', '-'], '', $phone)]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $user = $this->user();

        return [
            // A legacy display name over the limit must not block address recovery.
            'name' => ['sometimes', Rule::excludeIf($this->input('name') === $user->name), ...$this->nameRules()],
            'email' => ['sometimes', ...$this->emailRules($user->id)],
            'date_of_birth' => ['sometimes', ...$this->dateOfBirthRules(CarbonImmutable::today())],
            'phone_number' => ['sometimes', 'required', 'string', 'max:15', 'regex:/\A\+?[0-9]{7,15}\z/'],
            'location' => ['sometimes', 'required', 'string', 'max:40'],
            ...array_fill_keys([
                'id', 'user_id', 'owner_id', 'role', 'role_id', 'is_verified',
                'is_blocked', 'email_verified_at', 'age', 'gender', 'marital_status',
            ], 'missing'),
        ];
    }
}
