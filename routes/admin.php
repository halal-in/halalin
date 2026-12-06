<?php

use App\Http\Controllers\Admin\AccessController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\KycController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin')->name('admin.')->group(function () {
    Route::redirect('/', '/admin/dashboard')->name('index');

    Route::get('login', [AuthController::class, 'show'])->name('login');
    Route::post('login', [AuthController::class, 'login'])->name('login.attempt');

    Route::middleware('admin.session')->group(function () {
        Route::get('dashboard', DashboardController::class)->name('dashboard');
        Route::get('pengguna', UserController::class)->name('users');
        Route::get('verifikasi-kyc', KycController::class)->name('kyc');
        Route::get('laporan', ReportController::class)->name('reports');
        Route::get('hak-akses', AccessController::class)->name('access');
        Route::post('logout', [AuthController::class, 'logout'])->name('logout');
    });
});
