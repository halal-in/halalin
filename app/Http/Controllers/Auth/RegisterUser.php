<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\Request;
use Laravel\Fortify\Contracts\CreatesNewUsers;
use Laravel\Fortify\Contracts\RegisterResponse;
use Laravel\Fortify\Http\Controllers\RegisteredUserController;

class RegisterUser extends RegisteredUserController
{
    public function store(Request $request, CreatesNewUsers $creator): RegisterResponse
    {
        // Fortify lowercases the address before invoking registration validation.
        if ($request->has('email') && ! is_string($request->input('email'))) {
            $request->merge(['email' => '']);
        }

        return parent::store($request, $creator);
    }
}
