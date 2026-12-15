<?php

namespace App\Actions\Taaruf;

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
    /**
     * @return list<InterestCard>
     */
    public function execute(User $user): array
    {
        return [];
    }
}
