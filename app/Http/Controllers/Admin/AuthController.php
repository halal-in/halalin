<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Moderator sign-in with an account from the `users` table (guard `admin`).
 * Only roles with `is_moderator = true` that are not sanctioned may enter.
 */
class AuthController extends Controller
{
    public function show(): Response|RedirectResponse
    {
        if (Auth::guard('admin')->check()) {
            return redirect()->route('admin.dashboard');
        }

        return Inertia::render('admin/login', [
            // Seeder demo account hint (AdminPanelSeeder); never sent in production.
            'demoCredentials' => app()->isProduction() ? null : [
                'email' => 'sari@zawjan.id',
                'password' => 'password',
            ],
        ]);
    }

    public function login(Request $request): RedirectResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        // 5 failed attempts per minute per email + IP, reported as a form error so
        // Inertia shows it on the page instead of a raw 429.
        $throttleKey = 'admin-login|'.$credentials['email'].'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            throw ValidationException::withMessages([
                'email' => 'Terlalu banyak percobaan masuk. Coba lagi dalam '
                    .RateLimiter::availableIn($throttleKey).' detik.',
            ]);
        }

        $guard = Auth::guard('admin');

        if (! $guard->validate($credentials)) {
            RateLimiter::hit($throttleKey, 60);

            throw ValidationException::withMessages(['email' => 'Email atau kata sandi tidak sesuai.']);
        }

        /** @var User $user */
        $user = User::with('role.permissions')->where('email', $credentials['email'])->firstOrFail();

        if (! $user->isModerator()) {
            throw ValidationException::withMessages(['email' => 'Akun ini tidak memiliki akses ke panel moderator.']);
        }

        if ($user->isSanctioned()) {
            throw ValidationException::withMessages(['email' => 'Akun moderator ini sedang dinonaktifkan.']);
        }

        RateLimiter::clear($throttleKey);
        $guard->login($user);
        $request->session()->regenerate();

        AuditLog::record($user, 'auth.login', 'masuk ke panel moderator', $user);

        return redirect()->route('admin.dashboard');
    }

    public function logout(Request $request): RedirectResponse
    {
        $user = Auth::guard('admin')->user();

        if ($user) {
            AuditLog::record($user, 'auth.logout', 'keluar dari panel moderator', $user);
        }

        // Only the admin guard: a participant session in the same browser stays.
        Auth::guard('admin')->logout();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
