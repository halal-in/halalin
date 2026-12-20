<?php

namespace App\Http\Requests\Settings;

use App\Concerns\PasswordValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class PasswordUpdateRequest extends FormRequest
{
    use PasswordValidationRules;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'current_password' => $this->currentPasswordRules(),
            'password' => $this->passwordRules(),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'current_password.required' => 'Masukkan kata sandi saat ini.',
            'current_password.string' => 'Kata sandi saat ini harus berupa teks.',
            'current_password.current_password' => 'Kata sandi saat ini salah.',
            'password.required' => 'Masukkan kata sandi baru.',
            'password.string' => 'Kata sandi baru harus berupa teks.',
            'password.confirmed' => 'Konfirmasi tidak cocok dengan kata sandi baru.',
            'password.min' => 'Kata sandi baru harus terdiri dari minimal :min karakter.',
            'password.password.mixed' => 'Kata sandi baru harus memuat huruf besar dan huruf kecil.',
            'password.password.letters' => 'Kata sandi baru harus memuat setidaknya satu huruf.',
            'password.password.numbers' => 'Kata sandi baru harus memuat setidaknya satu angka.',
            'password.password.symbols' => 'Kata sandi baru harus memuat setidaknya satu simbol.',
            'password.password.uncompromised' => 'Kata sandi ini pernah muncul dalam kebocoran data. Pilih kata sandi lain.',
        ];
    }
}
