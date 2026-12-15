<?php

namespace App\Http\Middleware;

use App\Models\KycVerification;
use App\Models\User;
use App\Models\UserReport;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signed-in moderator (guard `admin`) for every panel page and action.
 * Makes `admin` the default guard for the request, so $request->user() is the moderator.
 */
class EnsureAdminSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('admin');
        /** @var User|null $user */
        $user = $guard->user();

        if (! $user) {
            return redirect()->route('admin.login');
        }

        $user->loadMissing('role.permissions');

        // Role changed or account sanctioned since sign-in: end the panel session.
        if (! $user->isModerator() || $user->isSanctioned()) {
            $guard->logout();

            return redirect()->route('admin.login')
                ->withErrors(['email' => 'Akses panel moderator untuk akun ini sudah tidak aktif.']);
        }

        Auth::shouldUse('admin');

        Inertia::share('admin', fn () => [
            'name' => $user->name,
            'role' => $user->role->label ?? $user->role->name,
            'permissions' => $user->adminPermissions(),
            'badges' => [
                'kyc' => KycVerification::where('status', 'pending')->count(),
                'reports' => UserReport::whereIn('status', UserReport::OPEN_STATUSES)->count(),
            ],
        ]);

        return $next($request);
    }
}
