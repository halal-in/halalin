<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\SanctionMessage;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Participant app: a user who gets suspended or banned by a moderator while signed in
 * is signed out on their next request (FR-18). Only touches the `web` guard.
 */
class LogoutSanctionedUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('web');
        /** @var User|null $user */
        $user = $guard->user();

        if ($user && $user->isSanctioned()) {
            $guard->logout();

            return redirect()->route('login')->withErrors(['email' => SanctionMessage::for($user)]);
        }

        return $next($request);
    }
}
