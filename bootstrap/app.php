<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Auth\Middleware\EnsureEmailIsVerified;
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

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontFlash('invitation_code');
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*')
                || $request->routeIs('pendamping.invitation.*')
                || $request->routeIs('pendamping.association.*')
                || ($request->routeIs('register.store') && $request->has('invitation_code'))
                || $request->expectsJson(),
        );
    })->create();
