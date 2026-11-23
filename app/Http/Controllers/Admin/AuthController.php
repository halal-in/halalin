<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class AuthController extends Controller
{
    public function show(Request $request): View|RedirectResponse
    {
        if ($request->session()->get('admin_logged_in')) {
            return redirect()->route('admin.dashboard');
        }

        return view('admin.auth.login');
    }

    /**
     * Dummy login: compares against config/admin.php. No database access.
     */
    public function login(Request $request): RedirectResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $validEmail = Str::lower((string) config('admin.email'));
        $validPassword = (string) config('admin.password');

        if (! hash_equals($validEmail, $credentials['email'])
            || ! hash_equals($validPassword, $credentials['password'])) {
            throw ValidationException::withMessages([
                'email' => 'Email atau kata sandi tidak sesuai.',
            ]);
        }

        $request->session()->regenerate();
        $request->session()->put([
            'admin_logged_in' => true,
            'admin_name' => config('admin.name'),
            'admin_email' => $validEmail,
        ]);

        return redirect()->route('admin.dashboard');
    }

    public function logout(Request $request): RedirectResponse
    {
        $request->session()->forget(['admin_logged_in', 'admin_name', 'admin_email']);
        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
