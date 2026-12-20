<?php

use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Middleware\EnsureAccountContext;
use App\Http\Responses\PrivateInertiaPage;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])
        ->middleware(EnsureAccountContext::class)
        ->name('profile.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('settings/profile/test-identity', [ProfileController::class, 'submitTestIdentity'])
        ->middleware(EnsureAccountContext::class)
        ->name('profile.test-identity');

    Route::delete('settings/profile', [ProfileController::class, 'destroy'])
        ->middleware(EnsureAccountContext::class)
        ->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware(['throttle:6,1', EnsureAccountContext::class])
        ->name('user-password.update');

    Route::get('settings/appearance', fn (Request $request) => PrivateInertiaPage::render($request, 'settings/appearance'))
        ->name('appearance.edit');
});
