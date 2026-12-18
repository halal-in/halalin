<?php

namespace App\Http\Responses;

use App\Support\AccountProgress;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

class RegisterResponse implements RegisterResponseContract
{
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return response()->json('', 201);
        }

        if (config('team_testing.auto_verify_email') && $request->user()) {
            return redirect()->route(AccountProgress::homeRoute($request->user()));
        }

        return redirect()->intended(Fortify::redirects('register'));
    }
}
