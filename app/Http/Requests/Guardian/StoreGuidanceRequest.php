<?php

namespace App\Http\Requests\Guardian;

use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreGuidanceRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();
        if (! $user instanceof User) {
            return false;
        }

        $routeChatRoom = $this->route('chatRoom');
        $chatRoom = $routeChatRoom instanceof ChatRoom
            ? $routeChatRoom
            : (is_int($routeChatRoom) || is_string($routeChatRoom)
                ? ChatRoom::with('interest')->find($routeChatRoom)
                : null);

        if (! $chatRoom instanceof ChatRoom || $chatRoom->status !== 'unlocked') {
            return false;
        }

        $interest = $chatRoom->interest;
        if (! $interest instanceof Interest) {
            return false;
        }

        return $user->can('sendGuidance', $interest);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'body' => ['required', 'string', 'max:8000'],
            'is_encrypted' => ['nullable', 'boolean'],
            'iv' => ['nullable', 'string', 'max:64'],
            'key_version' => ['nullable', 'integer', 'min:1'],
            'ciphertext_sha256' => ['nullable', 'string', 'size:64'],
        ];
    }
}
