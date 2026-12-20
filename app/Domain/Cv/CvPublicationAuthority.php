<?php

namespace App\Domain\Cv;

use App\Models\User;

interface CvPublicationAuthority
{
    /**
     * Authorize the actor as owner against the current profile, authoritative KYC,
     * verified gender and account restrictions. Deny unless those checks pass.
     *
     * @return array<string, value-of<CvAudience>> The approved system limits for every field.
     */
    public function authorizePublication(User $owner): array;

    /** Authorize withdrawal by the owner under current account policy. */
    public function authorizeWithdrawal(User $owner): void;
}
