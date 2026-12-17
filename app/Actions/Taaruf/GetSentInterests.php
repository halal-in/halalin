<?php

namespace App\Actions\Taaruf;

use App\Models\Interest;
use App\Models\User;

/**
 * Fase 1 (B): pengajuan terkirim, yaitu interest dengan `sender_id` = user.
 *
 * Panggil `markExpiredIfNeeded()` pada tiap interest, lalu bentuk setiap
 * kartu lewat PresentInterestCard.
 *
 * @phpstan-import-type InterestCard from PresentInterestCard
 */
class GetSentInterests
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
            ->where('sender_id', $user->id)
            ->where('status', '!=', Interest::STATUS_BERHENTI)
            ->with(['sender.guardian.user', 'receiver.guardian.user'])
            ->get();

        // Tandai dulu, baru saring, agar yang lewat batas tetap tercatat expired.
        $interests->each(fn (Interest $interest) => $interest->markExpiredIfNeeded());

        $sorted = $interests
            ->reject(fn (Interest $interest): bool => $interest->status === Interest::STATUS_BERHENTI)
            ->sort(fn (Interest $a, Interest $b): int => [$b->created_at, $b->id]
                <=> [$a->created_at, $a->id])
            ->values();

        $cards = [];
        foreach ($sorted as $interest) {
            $cards[] = $this->presenter->execute($interest, $user);
        }

        return $cards;
    }
}
