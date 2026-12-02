<?php

namespace App\Actions\Taaruf;

use App\Models\User;

/**
 * Fase 1 (A): pengajuan masuk, yaitu interest dengan `receiver_id` = user.
 *
 * Panggil `markExpiredIfNeeded()` pada tiap interest, lalu bentuk setiap
 * kartu lewat PresentInterestCard.
 *
 * @phpstan-import-type InterestCard from PresentInterestCard
 */
class GetIncomingInterests
{
    /**
     * @return list<InterestCard>
     */
    public function execute(User $user): array
    {
        return [];
    }
}
