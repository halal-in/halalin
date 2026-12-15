<?php

namespace App\Domain\Directory;

use App\Models\CvPublication;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * Read-side authorization supplied by the owners of account eligibility and
 * privacy. Not interchangeable with permission to publish one's own CV.
 */
interface DirectoryEligibility
{
    /** False if an authoritative eligibility or privacy dependency is not ready. */
    public function isAvailable(): bool;

    public function canView(User $viewer): bool;

    /**
     * Return a database query for users this viewer is allowed to discover,
     * including current target eligibility, an approved catalog identity, and
     * any viewer-specific restrictions.
     *
     * @return Builder<User>
     */
    public function discoverableUsers(User $viewer): Builder;

    /**
     * Return the approved catalog identity for this publication and viewer, or
     * null. Use authorized publication data only; never fall back to an account
     * name or issue one query per candidate.
     */
    public function catalogIdentity(User $viewer, CvPublication $publication): ?string;
}
