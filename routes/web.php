<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\GuardianPortalController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\TaarufStatusController;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');

    Route::controller(ChatController::class)->group(function() {
        Route::get('/chat/{room?}', 'index')->name('chat');
        Route::post('/chat/{room}/messages', 'storeMessage')->name('chat.store');
    });

    Route::prefix('guardian')->name('guardian.')->group(function() {
        Route::get('/portal', [GuardianPortalController::class, 'index'])->name('portal');
        Route::post('/interests/{interest}/approve', [GuardianPortalController::class, 'approve'])->name('interests.approve');
        Route::post('/chat-rooms/{chatRoom}/guidance', [GuardianPortalController::class, 'sendGuidance'])->name('chat.guidance');
        Route::post('/interests/{interest}/terminate', [GuardianPortalController::class, 'terminate'])->name('interests.terminate');
    });
    
    Route::prefix('taaruf')->name('taaruf.')->group(function () {
        Route::get('/', [TaarufStatusController::class, 'index'])->name('index');
        Route::post('/{interest}/approve-stage4', [TaarufStatusController::class, 'approveStage4'])->name('approve-stage4');
        Route::post('/{interest}/pause', [TaarufStatusController::class, 'pause'])->name('pause');
        Route::post('/{interest}/terminate', [TaarufStatusController::class, 'terminate'])->name('terminate');
    });
});

require __DIR__.'/settings.php';
