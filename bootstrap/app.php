<?php

use App\Http\Middleware\EnsureAccountContext;
use App\Http\Middleware\EnsureAdminPermission;
use App\Http\Middleware\EnsureAdminSession;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LogoutSanctionedUser;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);
        $middleware->trimStrings(except: ['policies.*.version']);
        // Blank CV answers clear a field, while explicit null values are invalid.
        $middleware->convertEmptyStringsToNull(except: [
            fn (Request $request) => $request->isMethod('PUT') && $request->is('cv/draft'),
        ]);
        $middleware->prependToPriorityList(SubstituteBindings::class, EnsureEmailIsVerified::class);
        // Keep the guard after authentication and throttling, ahead of Fortify's password challenge.
        $middleware->prependToPriorityList(EnsureEmailIsVerified::class, EnsureAccountContext::class);
        $middleware->appendToPriorityList(EnsureEmailIsVerified::class, RequirePassword::class);

        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'admin.session' => EnsureAdminSession::class,
            'admin.can' => EnsureAdminPermission::class,
        ]);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            LogoutSanctionedUser::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontFlash('invitation_code');
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*')
                || $request->routeIs('pendamping.invitation.*')
                || $request->routeIs('pendamping.association.*')
                || $request->expectsJson(),
        );
    })->create();
