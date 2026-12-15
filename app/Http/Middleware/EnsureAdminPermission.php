<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * `admin.can:<permission>` — the moderator's role must hold the permission in the
 * Hak Akses matrix (role_permissions). super_admin always passes.
 */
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
