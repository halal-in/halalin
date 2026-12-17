<?php

namespace App\Actions\Taaruf;

use App\Models\Interest;
use App\Models\User;

/**
 * Pengajuan masuk yang masih aktif, yaitu interest dengan `receiver_id` = user
 * dan status bukan BERHENTI. Pengajuan yang sudah berakhir hanya tampil di
 * halaman Berakhir.
 *
 * Urutan: yang masih menunggu jawaban di atas, lalu yang terbaru.
 *
 * @phpstan-import-type InterestCard from PresentInterestCard
 */
class GetIncomingInterests
{
    public function __construct(private PresentInterestCard $presenter) {}

    /**
     * @return list<InterestCard>
     */
    public function execute(User $user): array
    {
        // BERHENTI disaring di query karena markExpiredIfNeeded() tidak
        // mengubahnya; hasil akhirnya sama dengan menandai semua lalu menyaring.
        $interests = Interest::query()
            ->where('receiver_id', $user->id)
            ->where('status', '!=', Interest::STATUS_BERHENTI)
            ->with(['sender.guardian.user', 'receiver.guardian.user'])
            ->get();

        // Tandai dulu, baru saring, agar yang lewat batas tetap tercatat expired.
        $interests->each(fn (Interest $interest) => $interest->markExpiredIfNeeded());

        return $interests
            ->reject(fn (Interest $interest): bool => $interest->status === Interest::STATUS_BERHENTI)
            // Pengirim terkena sanksi: sembunyikan yang belum dijawab tanpa mengubah
            // statusnya. Yang sudah diterima tetap tampil.
            ->reject(fn (Interest $interest): bool => $interest->isAwaitingResponse()
                && (bool) $interest->sender?->isSanctioned())
            ->sort(fn (Interest $a, Interest $b): int => [$b->isAwaitingResponse(), $b->created_at, $b->id]
                <=> [$a->isAwaitingResponse(), $a->created_at, $a->id])
            ->map(fn (Interest $interest): array => $this->presenter->execute($interest, $user))
            ->values()
            ->all();
    }
}
