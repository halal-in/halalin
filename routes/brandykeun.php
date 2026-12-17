<?php

use App\Http\Controllers\Brandykeun\E2eeKeyController;
use App\Http\Controllers\Brandykeun\KycVerificationController;
use App\Http\Controllers\Brandykeun\PhotoPrivacyController;
use App\Http\Controllers\Brandykeun\SafetyController;
use Illuminate\Support\Facades\Route;

// Dual-guard (web owner/reporter OR admin moderator) private media endpoints.
Route::middleware('web')->group(function () {
    Route::get('/kyc/{kyc}/dokumen/{type}', [KycVerificationController::class, 'document'])
        ->whereNumber('kyc')
        ->whereIn('type', ['ktp', 'selfie'])
        ->name('brandykeun.kyc.document');

    Route::get('/laporan/bukti/{report}', [SafetyController::class, 'evidence'])
        ->whereNumber('report')
        ->name('brandykeun.reports.evidence');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // KYC & Watermark
    Route::get('/verifikasi', [KycVerificationController::class, 'show'])->name('brandykeun.kyc.show');
    Route::post('/verifikasi', [KycVerificationController::class, 'store'])->name('brandykeun.kyc.store');

    // Privasi Foto Penuh
    Route::get('/privasi', [PhotoPrivacyController::class, 'index'])->name('brandykeun.privacy.index');
    Route::post('/privasi/foto', [PhotoPrivacyController::class, 'upload'])->name('brandykeun.privacy.upload');
    Route::delete('/privasi/foto/{photo}', [PhotoPrivacyController::class, 'destroy'])->whereNumber('photo')->name('brandykeun.privacy.destroy');
    Route::post('/privasi/izin', [PhotoPrivacyController::class, 'grant'])->name('brandykeun.privacy.grant');
    Route::post('/privasi/izin/{grant}/konfirmasi', [PhotoPrivacyController::class, 'confirm'])->whereNumber('grant')->name('brandykeun.privacy.confirm');
    Route::post('/privasi/izin/{grant}/cabut', [PhotoPrivacyController::class, 'revoke'])->whereNumber('grant')->name('brandykeun.privacy.revoke');
    Route::get('/privasi/foto/{photo}/view', [PhotoPrivacyController::class, 'view'])->whereNumber('photo')->name('brandykeun.privacy.view');

    // Keamanan, Pelaporan & Blokir
    Route::get('/keamanan', [SafetyController::class, 'index'])->name('brandykeun.safety.index');
    Route::get('/laporan/baru', [SafetyController::class, 'create'])->name('brandykeun.reports.create');
    Route::post('/laporan', [SafetyController::class, 'store'])->name('brandykeun.reports.store');
    Route::post('/blokir', [SafetyController::class, 'block'])->name('brandykeun.blocks.store');
    Route::delete('/blokir/{user}', [SafetyController::class, 'unblock'])->whereNumber('user')->name('brandykeun.blocks.destroy');

    // E2EE Web Crypto Keys
    Route::get('/e2ee/keys', [E2eeKeyController::class, 'index'])->name('brandykeun.e2ee.keys.index');
    Route::post('/e2ee/keys', [E2eeKeyController::class, 'store'])->name('brandykeun.e2ee.keys.store');
    Route::get('/chat/{room}/keys', [E2eeKeyController::class, 'showRoomKeys'])->whereNumber('room')->name('brandykeun.e2ee.room-keys.show');
    Route::post('/chat/{room}/keys', [E2eeKeyController::class, 'storeRoomKeys'])->whereNumber('room')->name('brandykeun.e2ee.room-keys.store');
});
