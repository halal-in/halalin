<?php

namespace App\Http\Controllers\Pengajuan;

use App\Actions\Taaruf\GetIncomingInterests;
use App\Actions\Taaruf\GetSentInterests;
use App\Actions\Taaruf\PresentInterestCard;
use App\Actions\Taaruf\PresentLastMessage;
use App\Http\Controllers\Controller;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class PengajuanController extends Controller
{
    /**
     * Daftar pengajuan masuk dan terkirim.
     */
    public function index(
        Request $request,
        #[CurrentUser] User $user,
        GetIncomingInterests $incoming,
        GetSentInterests $sent,
    ): Response {
        return Inertia::render('pengajuan/index', [
            'tab' => $request->query('tab') === 'terkirim' ? 'terkirim' : 'masuk',
            'incoming' => $incoming->execute($user),
            'sent' => $sent->execute($user),
            'hasActiveProcess' => Interest::userHasActiveProcess($user->id),
            'hasGuardian' => $user->guardian()->exists() || $user->pendampingAssociation()->exists(),
        ]);
    }

    /**
     * Detail satu pengajuan dari sudut pandang calon.
     */
    public function show(
        #[CurrentUser] User $user,
        Interest $interest,
        PresentInterestCard $presenter,
        PresentLastMessage $lastMessage,
    ): Response {
        Gate::authorize('viewAsCandidate', $interest);

        $interest->markExpiredIfNeeded();

        $mode = match (true) {
            $interest->status === Interest::STATUS_BERHENTI => 'ended',
            $interest->receiver_id === $user->id => 'incoming',
            default => 'sent',
        };

        return Inertia::render('pengajuan/show', [
            'mode' => $mode,
            'interest' => $presenter->execute($interest, $user),
            'lastMessage' => $mode === 'ended' ? $lastMessage->execute($interest, $user) : null,
        ]);
    }
}
