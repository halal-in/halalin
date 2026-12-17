<?php

namespace App\Http\Controllers\Pengajuan;

use App\Actions\Taaruf\ActivateTaaruf;
use App\Actions\Taaruf\CaseAssignments;
use App\Http\Controllers\Controller;
use App\Http\Requests\Pengajuan\DeclineInterestRequest;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class IncomingInterestController extends Controller
{
    /**
     * Terima pengajuan. Status tetap JEDA di tahap 1 sampai kedua wali setuju;
     * pengajuan masuk lain otomatis terkunci lewat `userHasActiveProcess`.
     */
    public function accept(
        #[CurrentUser] User $user,
        Interest $interest,
        ActivateTaaruf $activate,
    ): RedirectResponse {
        // Lewat batas dicatat expired sebelum ditolak otorisasi.
        $interest->markExpiredIfNeeded();
        Gate::authorize('respond', $interest);

        // Urutan wajib: locking read (interest, lalu users) dulu; query biasa
        // baru setelah kunci didapat, supaya snapshot MySQL (REPEATABLE READ)
        // melihat commit proses lain. Jangan menambah SELECT biasa sebelum kunci.
        DB::transaction(function () use ($user, $interest): void {
            $locked = $this->lockAwaiting($interest, $user);

            // Kunci baris kedua calon agar dua penerimaan bersamaan pada
            // pengajuan berbeda tidak sama-sama lolos cek satu proses.
            $parties = User::query()
                ->whereKey([$locked->sender_id, $locked->receiver_id])
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $reject = fn (string $message) => throw ValidationException::withMessages(['interest' => $message]);

            if (Interest::userHasActiveProcess($locked->receiver_id, $locked->id)) {
                $reject('Kamu sedang menjalani proses ta\'aruf lain.');
            }

            if (Interest::userHasActiveProcess($locked->sender_id, $locked->id)) {
                $reject('Pengirim sedang menjalani proses ta\'aruf lain.');
            }

            if ($parties->count() !== 2 || $parties->contains(fn (User $party): bool => $party->isSanctioned())) {
                $reject('Pengajuan ini tidak dapat diproses.');
            }

            CaseAssignments::bindForAcceptance($locked, $parties[$locked->sender_id], $parties[$locked->receiver_id]);
            $locked->update(['receiver_approved_at' => now()]);
        });

        // Biasanya false karena wali belum setuju; tetap dipanggil untuk kasus
        // wali sudah menyetujui lebih dulu.
        $activate->execute($interest->refresh());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengajuan diterima. Menunggu persetujuan wali.',
        ]);

        return to_route('pengajuan.show', $interest);
    }

    /**
     * Tolak pengajuan. Tetap boleh walaupun penerima sedang terkunci proses lain.
     */
    public function decline(
        DeclineInterestRequest $request,
        #[CurrentUser] User $user,
        Interest $interest,
    ): RedirectResponse {
        $reason = $request->validated('end_reason');

        DB::transaction(function () use ($user, $interest, $reason): void {
            $this->lockAwaiting($interest, $user)->update([
                'status' => Interest::STATUS_BERHENTI,
                'end_type' => Interest::END_DECLINED,
                'end_reason' => $reason,
                'ended_by' => $user->id,
                'ended_at' => now(),
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengajuan telah ditolak.',
        ]);

        return to_route('pengajuan.index', ['tab' => 'masuk']);
    }

    /**
     * Ambil ulang pengajuan dengan kunci baris dan ulangi pengecekan respond,
     * untuk mencegah balapan dengan pembatalan atau klik ganda.
     */
    private function lockAwaiting(Interest $interest, User $user): Interest
    {
        $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();

        abort_if(
            $locked === null
                || $locked->receiver_id !== $user->id
                || ! $locked->isAwaitingResponse()
                || $locked->isResponseExpired(),
            403,
        );

        return $locked;
    }
}
