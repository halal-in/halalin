<?php

namespace App\Http\Requests\Guardian;

use App\Models\Interest;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class ApproveInterestRequest extends FormRequest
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

        $routeInterest = $this->route('interest');
        $interest = $routeInterest instanceof Interest
            ? $routeInterest
            : (is_int($routeInterest) || is_string($routeInterest)
                ? Interest::find($routeInterest)
                : null);

        if (! $interest instanceof Interest) {
            return false;
        }

        return $user->can('approve', $interest);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [];
    }
}
