<?php

namespace App\Http\Requests\Pengajuan;

use App\Models\Interest;
use App\Rules\NoContactInfo;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreInterestRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', Interest::class) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'publication_id' => ['required', 'integer', 'min:1'],
            'confirmation' => ['required', 'string', 'size:64'],
            'receiver_id' => ['missing'],
            'sender_id' => ['missing'],
            'message' => ['nullable', 'string', 'max:1000', new NoContactInfo],
        ];
    }
}
