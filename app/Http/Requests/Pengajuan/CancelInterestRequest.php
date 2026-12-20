<?php

namespace App\Http\Requests\Pengajuan;

use App\Models\Interest;
use App\Rules\NoContactInfo;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class CancelInterestRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('cancel', $this->route('interest')) ?? false;
    }

    /**
     * Berjalan sebelum authorize(), agar pengajuan yang lewat batas tercatat
     * kedaluwarsa dan bukan dibatalkan.
     */
    protected function prepareForValidation(): void
    {
        $interest = $this->route('interest');

        if ($interest instanceof Interest) {
            $interest->markExpiredIfNeeded();
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'end_reason' => ['nullable', 'string', 'max:500', new NoContactInfo],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'end_reason' => 'alasan',
        ];
    }
}
