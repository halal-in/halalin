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
        Route::get('dashboard', DashboardController::class)->middleware('admin.can:dashboard')->name('dashboard');
        Route::get('pengguna', [UserController::class, 'index'])->middleware('admin.can:dashboard')->name('users');
        Route::get('pengguna/export', [UserController::class, 'export'])->middleware('admin.can:dashboard')->name('users.export');
        Route::post('pengguna/{user}/teguran', [UserController::class, 'warn'])->middleware('admin.can:sanctions')->name('users.warn');
        Route::post('pengguna/{user}/tangguhkan', [UserController::class, 'suspend'])->middleware('admin.can:sanctions')->name('users.suspend');
        Route::post('pengguna/{user}/blokir', [UserController::class, 'ban'])->middleware('admin.can:sanctions')->name('users.ban');
        Route::post('pengguna/{user}/pulihkan', [UserController::class, 'restore'])->middleware('admin.can:sanctions')->name('users.restore');
        Route::get('verifikasi-kyc', [KycController::class, 'index'])->middleware('admin.can:kyc_view')->name('kyc');
        Route::post('verifikasi-kyc/{kyc}/keputusan', [KycController::class, 'decide'])->middleware('admin.can:kyc_decide')->name('kyc.decide');
        Route::post('verifikasi-kyc/{kyc}/catatan', [KycController::class, 'note'])->middleware('admin.can:kyc_view')->name('kyc.note');
        Route::get('laporan', [ReportController::class, 'index'])->middleware('admin.can:reports')->name('reports');
        Route::post('laporan/{report}/eskalasi', [ReportController::class, 'escalate'])->middleware('admin.can:reports')->name('reports.escalate');
        Route::post('laporan/{report}/tutup', [ReportController::class, 'close'])->middleware('admin.can:sanctions')->name('reports.close');
        Route::get('hak-akses', [AccessController::class, 'index'])->middleware('admin.can:rbac')->name('access');
        Route::post('logout', [AuthController::class, 'logout'])->name('logout');
    });
});
