<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Actions\Fortify\SendRegistrationVerification;
use App\Http\Controllers\Auth\RegisterUser;
use App\Http\Controllers\Auth\ResendVerificationNotification;
use App\Http\Middleware\EnsureAccountContext;
use App\Http\Responses\LoginResponse;
use App\Http\Responses\LogoutResponse;
use App\Http\Responses\PrivateInertiaPage;
use App\Http\Responses\RegisterResponse;
use App\Models\User;
use App\Support\RegistrationPolicies;
use App\Support\SanctionMessage;
use Illuminate\Auth\Listeners\SendEmailVerificationNotification;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\LogoutResponse as LogoutResponseContract;
use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Controllers\EmailVerificationNotificationController;
use Laravel\Fortify\Http\Controllers\RegisteredUserController;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(SendEmailVerificationNotification::class, SendRegistrationVerification::class);
        $this->app->bind(EmailVerificationNotificationController::class, ResendVerificationNotification::class);
        $this->app->bind(RegisteredUserController::class, RegisterUser::class);
        $this->app->bind(LoginResponseContract::class, LoginResponse::class);
        $this->app->bind(TwoFactorLoginResponse::class, LoginResponse::class);
        $this->app->bind(LogoutResponseContract::class, LogoutResponse::class);
        $this->app->bind(RegisterResponseContract::class, RegisterResponse::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();

        $this->app->booted(function (): void {
            $twoFactorManagement = [
                'two-factor.enable', 'two-factor.confirm', 'two-factor.disable',
                'two-factor.qr-code', 'two-factor.secret-key',
                'two-factor.recovery-codes', 'two-factor.regenerate-recovery-codes',
            ];

            foreach (Route::getRoutes()->getRoutes() as $route) {
                if (in_array($route->getName(), $twoFactorManagement, true)) {
                    $route->middleware([EnsureAccountContext::class, 'verified']);
                } elseif (in_array($route->getName(), ['verification.send', 'password.confirm.store'], true)) {
                    $route->middleware(EnsureAccountContext::class);
                }
            }
        });
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);

        // Moderator sanctions lock the account (FR-18): banned or currently suspended
        // participants are refused at login with the reason.
        Fortify::authenticateUsing(function (Request $request) {
            $user = User::where('email', $request->input(Fortify::username()))->first();

            if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
                return null;
            }

            if ($user->isSanctioned()) {
                throw ValidationException::withMessages([Fortify::username() => SanctionMessage::for($user)]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'canRegister' => Features::enabled(Features::registration()) && RegistrationPolicies::available(),
            'status' => $request->session()->get('status'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('auth/reset-password', [
            'email' => $request->email,
            'token' => $request->route('token'),
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(function (Request $request) {
            $policies = RegistrationPolicies::current();
            $invited = $request->boolean('invited');

            $props = [
                'passwordRules' => Password::defaults()->toPasswordRulesString(),
                'policies' => $policies,
                'invited' => $invited,
            ];

            return $invited
                ? PrivateInertiaPage::render($request, 'auth/register', $props)
                : Inertia::render('auth/register', $props);
        });

        Fortify::verifyEmailView(fn (Request $request) => PrivateInertiaPage::render($request, 'auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn (Request $request) => PrivateInertiaPage::render($request, 'auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            return Limit::perMinute(5)->by($throttleKey);
        });

    }
}
