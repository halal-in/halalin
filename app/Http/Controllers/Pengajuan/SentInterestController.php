<?php

namespace App\Http\Controllers\Pengajuan;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pengajuan\CancelInterestRequest;
use App\Http\Requests\Pengajuan\StoreInterestRequest;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class SentInterestController extends Controller
{
    /**
     * Fase 1 (B): halaman konfirmasi sebelum mengirim.
     */
    public function create(User $user): never
    {
        Gate::authorize('create', Interest::class);

        abort(501);
    }

    /**
     * Fase 1 (B): kirim pengajuan.
     */
    public function store(StoreInterestRequest $request): never
    {
        abort(501);
    }

    /**
     * Fase 1 (B): batalkan pengajuan yang masih menunggu jawaban penerima.
     */
    public function cancel(
        CancelInterestRequest $request,
        #[CurrentUser] User $user,
        Interest $interest,
    ): RedirectResponse {
        $reason = $request->validated('end_reason');

        DB::transaction(function () use ($user, $interest, $reason): void {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();

            abort_if(
                $locked === null
                    || $locked->sender_id !== $user->id
                    || ! $locked->isAwaitingResponse()
                    || $locked->isResponseExpired(),
                403,
            );

            $locked->update([
                'status' => Interest::STATUS_BERHENTI,
                'end_type' => Interest::END_CANCELLED,
                'end_reason' => $reason,
                'ended_by' => $user->id,
                'ended_at' => now(),
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengajuan telah dibatalkan.',
        ]);

        return to_route('pengajuan.index', ['tab' => 'terkirim']);
    }
}
