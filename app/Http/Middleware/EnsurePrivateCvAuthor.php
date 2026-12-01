<?php

namespace App\Http\Middleware;

use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePrivateCvAuthor
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        abort_unless($user instanceof User && $user->role?->name === 'user' && ! $user->is_blocked, 403);

        $age = $user->date_of_birth === null
            ? $user->age
            : User::ageOn($user->date_of_birth, CarbonImmutable::today('Asia/Jakarta'));

        if (is_string($age)) {
            $legacyAge = trim($age);
            $age = ctype_digit($legacyAge) ? (int) $legacyAge : null;
        }

        abort_if($age !== null && $age < User::MINIMUM_AGES_BY_ROLE['user'], 403);

        return $next($request);
    }
}
