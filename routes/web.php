<?php

use App\Http\Controllers\ChatController;
use App\Http\Controllers\Directory\CandidateDirectoryController;
use App\Http\Controllers\GuardianPortalController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PendampingAssociationController;
use App\Http\Controllers\PendampingInvitationController;
use App\Http\Controllers\PendampingInvitationRedemptionController;
use App\Http\Controllers\Pengajuan\IncomingInterestController;
use App\Http\Controllers\Pengajuan\PengajuanController;
use App\Http\Controllers\Pengajuan\SentInterestController;
use App\Http\Controllers\RegistrationPolicyController;
use App\Http\Controllers\TaarufStatusController;
use App\Http\Middleware\EnsureAccountContext;
use App\Support\RegistrationPolicies;
use Illuminate\Support\Facades\Route;

Route::get('/', [HomeController::class, 'welcome'])->name('home');
Route::get('kebijakan/'.RegistrationPolicies::PLACEHOLDER_VERSION.'/{document}', RegistrationPolicyController::class)
    ->whereIn('document', array_keys(RegistrationPolicies::DOCUMENTS))
    ->name('registration.policy');
Route::get('onboarding', [HomeController::class, 'onboarding'])->middleware('auth')->name('onboarding');
Route::get('pendamping/invitation/redeem', [PendampingInvitationRedemptionController::class, 'entry'])->name('pendamping.invitation.entry');
Route::middleware('auth')->group(function () {
    Route::post('notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.read');
});

Route::middleware('auth')->name('pendamping.association.')->controller(PendampingAssociationController::class)->group(function () {
    Route::get('pendamping/association', 'show')->name('show');
    Route::get('pendamping/assignments', 'assignments')->name('assignments');
    Route::delete('pendamping/associations/{assignment}', 'destroy')->middleware(EnsureAccountContext::class)
        ->where('assignment', '[1-9][0-9]*')->name('destroy');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', [HomeController::class, 'dashboard'])->name('dashboard');

    Route::middleware('role:candidate')->group(function () {
        Route::get('directory', [CandidateDirectoryController::class, 'index'])->name('directory.index');
        Route::get('directory/{publication}', [CandidateDirectoryController::class, 'show'])
            ->whereNumber('publication')->name('directory.show');
    });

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
        Route::get('/chat/{room?}', 'index')->name('chat');
        Route::post('/chat/{room}/messages', 'storeMessage')->name('chat.store');
    });

    Route::middleware('role:guardian')->prefix('guardian')->name('guardian.')->group(function () {
        Route::get('/portal', [GuardianPortalController::class, 'index'])->name('portal');
        Route::post('/interests/{interest}/approve', [GuardianPortalController::class, 'approve'])
            ->whereNumber('interest')->name('interests.approve');
        Route::post('/interests/{interest}/pause', [GuardianPortalController::class, 'pause'])
            ->whereNumber('interest')->name('interests.pause');
        Route::post('/interests/{interest}/advance-stage', [GuardianPortalController::class, 'advanceStage'])
            ->whereNumber('interest')->name('interests.advance-stage');
        Route::post('/chat-rooms/{chatRoom}/guidance', [GuardianPortalController::class, 'sendGuidance'])
            ->whereNumber('chatRoom')->middleware('throttle:30,1')->name('chat.guidance');
        Route::post('/interests/{interest}/terminate', [GuardianPortalController::class, 'terminate'])
            ->whereNumber('interest')->name('interests.terminate');
    });

    Route::controller(PengajuanController::class)->prefix('pengajuan')->name('pengajuan.')->group(function () {
        Route::get('/', 'index')->middleware('role:candidate,guardian')->name('index');
        Route::get('/{interest}', 'show')->middleware('role:candidate')->whereNumber('interest')->name('show');
        Route::post('/wali', 'inviteGuardian')->middleware('role:candidate')->name('wali.store');
        Route::delete('/wali/{invitation}', 'cancelGuardianInvitation')->middleware('role:candidate')->whereNumber('invitation')->name('wali.cancel');
        Route::post('/wali/{invitation}/accept', 'acceptGuardianInvitation')->middleware('role:guardian')->whereNumber('invitation')->name('wali.accept');
        Route::post('/wali/{invitation}/decline', 'declineGuardianInvitation')->middleware('role:guardian')->whereNumber('invitation')->name('wali.decline');
    });

    Route::middleware('role:candidate')->prefix('pengajuan')->name('pengajuan.')->group(function () {
        Route::get('/konfirmasi/{publication}', [SentInterestController::class, 'create'])->whereNumber('publication')->name('create');
        Route::post('/', [SentInterestController::class, 'store'])->name('store');
        Route::post('/{interest}/accept', [IncomingInterestController::class, 'accept'])->whereNumber('interest')->name('accept');
        Route::post('/{interest}/decline', [IncomingInterestController::class, 'decline'])->whereNumber('interest')->name('decline');
        Route::post('/{interest}/cancel', [SentInterestController::class, 'cancel'])->whereNumber('interest')->name('cancel');
    });

    Route::prefix('taaruf')->name('taaruf.')->group(function () {
        Route::get('/', [TaarufStatusController::class, 'index'])->name('index');
        Route::post('/{interest}/approve-stage4', [TaarufStatusController::class, 'approveStage4'])->name('approve-stage4');
        Route::post('/{interest}/pause', [TaarufStatusController::class, 'pause'])->name('pause');
        Route::post('/{interest}/terminate', [TaarufStatusController::class, 'terminate'])->name('terminate');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/cv.php';
require __DIR__.'/admin.php';
require __DIR__.'/brandykeun.php';
