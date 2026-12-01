<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $roleName = $request->user()?->role?->name;

        if (! is_string($roleName) || ! in_array($roleName, $roles, true)) {
            abort(Response::HTTP_FORBIDDEN, 'Akses ditolak untuk peran akun Anda.');
        }

        return $next($request);
    }
}
