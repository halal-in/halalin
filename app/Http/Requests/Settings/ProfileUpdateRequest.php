<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use App\Models\User;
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
            'date_of_birth' => ['sometimes', ...$this->dateOfBirthRules(User::ageCalendarDate())],
            'phone_number' => ['sometimes', 'required', 'string', 'max:15', 'regex:/\A\+?[0-9]{7,15}\z/'],
            'location' => ['sometimes', 'required', 'string', 'max:40'],
            ...array_fill_keys([
                'id', 'user_id', 'owner_id', 'role', 'role_id', 'is_verified',
                'is_blocked', 'email_verified_at', 'age', 'gender', 'marital_status',
            ], 'missing'),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'required' => ':attribute wajib diisi.',
            'string' => ':attribute harus berupa teks.',
            'max.string' => ':attribute tidak boleh melebihi :max karakter.',
            'missing' => ':attribute tidak dapat diubah di sini.',
            'email.email' => 'Masukkan alamat email yang valid.',
            'email.unique' => 'Alamat email ini sudah digunakan.',
            'date_of_birth.date_format' => 'Masukkan tanggal lahir yang valid.',
            'date_of_birth.after_or_equal' => 'Masukkan tanggal lahir pada tahun 1000 atau setelahnya.',
            'date_of_birth.before_or_equal' => 'Tanggal lahir tidak boleh melebihi hari ini.',
            'phone_number.regex' => 'Masukkan 7 hingga 15 digit. Tanda + boleh ditambahkan di awal.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'name' => 'Nama tampilan',
            'email' => 'Alamat email',
            'date_of_birth' => 'Tanggal lahir',
            'phone_number' => 'Nomor telepon',
            'location' => 'Domisili',
        ];
    }
}
