<?php

namespace App\Providers;

use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\DefaultCvPublicationAuthority;
use App\Domain\Directory\DirectoryEligibility;
use App\Domain\Directory\ParticipantDirectoryEligibility;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(DirectoryEligibility::class, ParticipantDirectoryEligibility::class);
        $this->app->bind(CvPublicationAuthority::class, DefaultCvPublicationAuthority::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        RateLimiter::for('pendamping-invitation-delivery', function (Request $request): array {
            $owner = $request->user()?->getAuthIdentifier();

            return [
                Limit::perMinute(5)->by('minute:'.$owner),
                Limit::perHour(20)->by('hour:'.$owner),
            ];
        });

        RateLimiter::for('pendamping-invitation-redemption', fn (Request $request) => Limit::perMinute(5)
            ->by((string) $request->user()?->getAuthIdentifier()));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
