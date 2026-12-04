<?php

use App\Actions\Cv\CvVisibilityPreferences;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\GuardianPortalController;
use App\Http\Controllers\PendampingAssociationController;
use App\Http\Controllers\PendampingInvitationController;
use App\Http\Controllers\PendampingInvitationRedemptionController;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'welcome')->name('home');
Route::get('pendamping/invitation/redeem', [PendampingInvitationRedemptionController::class, 'entry'])->name('pendamping.invitation.entry');
Route::middleware('auth')->name('pendamping.association.')->controller(PendampingAssociationController::class)->group(function () {
    Route::get('pendamping/association', 'show')->name('show');
    Route::get('pendamping/assignments', 'assignments')->name('assignments');
    Route::delete('pendamping/associations/{assignment}', 'destroy')->where('assignment', '[1-9][0-9]*')->name('destroy');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function (Request $request, CvVisibilityPreferences $visibility) {
        $owner = $request->user();
        $canEditCv = EnsurePrivateCvAuthor::allows($owner);
        $canRestrictCv = ! $canEditCv && $visibility->canRestrictExisting($owner);
        if ($canRestrictCv) {
            Inertia::encryptHistory();
        }

        return inertia('dashboard', [
            'canEditCv' => $canEditCv,
            'canRestrictCv' => $canRestrictCv,
        ]);
    })->name('dashboard');

    Route::get('pendamping/invitation/manage', [PendampingInvitationController::class, 'manage'])->name('pendamping.manage');
    Route::get('pendamping/management', [PendampingAssociationController::class, 'management'])->name('pendamping.management');

    Route::prefix('pendamping/invitation')->name('pendamping.invitation.')->controller(PendampingInvitationController::class)->group(function () {
        Route::get('/', 'show')->name('show');
        Route::post('/', 'store')->middleware('throttle:pendamping-invitation-delivery')->name('store');
        Route::delete('/', 'destroy')->name('destroy');
        Route::post('retry', 'retry')->middleware('throttle:pendamping-invitation-delivery')->name('retry');
    });
    Route::post('pendamping/invitation/redeem', [PendampingInvitationRedemptionController::class, 'store'])
        ->middleware('throttle:pendamping-invitation-redemption')->name('pendamping.invitation.accept');

    Route::controller(ChatController::class)->group(function () {
        Route::get('/chat', 'index')->name('chat');
    });

    Route::prefix('guardian')->name('guardian.')->group(function () {
        Route::get('/portal', [GuardianPortalController::class, 'index'])->name('portal');
        Route::post('/interests/{interest}/approve', [GuardianPortalController::class, 'approve'])->name('interests.approve');
        Route::post('/chat-rooms/{chatRoom}/guidance', [GuardianPortalController::class, 'sendGuidance'])->name('chat.guidance');
        Route::post('/interests/{interest}/terminate', [GuardianPortalController::class, 'terminate'])->name('interests.terminate');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/cv.php';
