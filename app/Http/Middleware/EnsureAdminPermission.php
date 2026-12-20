<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Allow only configured panel permissions for moderators. */
class EnsureAdminPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        /** @var User|null $user */
        $user = $request->user('admin');

        abort_unless($user?->hasAdminPermission($permission), 403, 'Peran Anda tidak memiliki akses ke fitur ini.');

        return $next($request);
    }
}
