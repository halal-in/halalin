<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePrivateCvAuthor
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        abort_unless($user instanceof User && self::allows($user), 403);

        return $next($request);
    }

    public static function allows(User $user): bool
    {
        if ($user->accountRole() !== 'candidate' || $user->isSanctioned()) {
            return false;
        }

        $age = $user->date_of_birth === null
            ? $user->age
            : User::ageOn($user->date_of_birth, User::ageCalendarDate());

        if (is_string($age)) {
            $legacyAge = trim($age);
            $age = ctype_digit($legacyAge) ? (int) $legacyAge : null;
        }

        return $age === null || $age >= User::MINIMUM_AGES_BY_ROLE['candidate'];
    }
}
