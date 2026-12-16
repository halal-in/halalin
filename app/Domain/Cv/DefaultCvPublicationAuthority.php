<?php

namespace App\Domain\Cv;

use App\Models\User;

final class DefaultCvPublicationAuthority implements CvPublicationAuthority
{
    public function authorizePublication(User $owner): array
    {
        abort_unless(
            $owner->hasVerifiedEmail() && $owner->isParticipant() && ! $owner->isSanctioned(),
            403
        );

        // Kembalikan batas maksimal audiens per field
        return array_fill_keys(
            array_keys(CvPublicationContentValidator::fields()),
            CvAudience::Public->value
        );
    }

    public function authorizeWithdrawal(User $owner): void
    {
        abort_unless($owner->isParticipant(), 403);
    }
}