<?php

namespace App\Http\Controllers\Auth;

use App\Support\PendampingInvitationCredentials;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Contracts\CreatesNewUsers;
use Laravel\Fortify\Contracts\RegisterResponse;
use Laravel\Fortify\Http\Controllers\RegisteredUserController;

class RegisterUser extends RegisteredUserController
{
    public function store(Request $request, CreatesNewUsers $creator): RegisterResponse
    {
        abort_if($request->query->has('invitation_code'), 422, 'Submit the invitation code in the registration form.');
        $invited = PendampingInvitationCredentials::isSupplied($request->input('invitation_code'));
        if ($invited) {
            $key = 'pendamping-invited-registration:'.$request->ip();
            abort_if(RateLimiter::tooManyAttempts($key, 8), 429, 'Try invited registration again later.', [
                'Retry-After' => (string) RateLimiter::availableIn($key),
            ]);
            RateLimiter::hit($key);
        }

        // Fortify lowercases the address before invoking registration validation.
        if ($request->has('email') && ! is_string($request->input('email'))) {
            $request->merge(['email' => '']);
        }

        try {
            return parent::store($request, $creator);
        } catch (QueryException $exception) {
            if (! $invited) {
                throw $exception;
            }

            abort(503, 'Invited registration could not be completed. Try again.');
        }
    }
}
