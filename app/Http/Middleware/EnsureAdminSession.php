<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->session()->get('admin_logged_in')) {
            return redirect()->route('admin.login');
        }

        // Shared with every signed-in admin page (sidebar badges, header identity).
        // Badge counts are dummy until the KYC/report tables are wired up.
        Inertia::share('admin', [
            'name' => $request->session()->get('admin_name', config('admin.name')),
            'role' => config('admin.role'),
            'badges' => ['kyc' => 12, 'reports' => 5],
        ]);

        return $next($request);
    }
}
