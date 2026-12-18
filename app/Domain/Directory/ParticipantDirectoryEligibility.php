<?php

namespace App\Domain\Directory;

use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Models\CvPublication;
use App\Models\KycVerification;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/** Isolated team catalog. Real identity providers remain unconfigured. */
final class ParticipantDirectoryEligibility implements DirectoryEligibility
{
    public function isAvailable(): bool
    {
        return config('team_testing.discovery') && TestCvPublicationAuthority::enabled();
    }

    public function canView(User $viewer): bool
    {
        return $this->isAvailable() && $this->eligibleUsers()->whereKey($viewer->id)->exists();
    }

    public function discoverableUsers(User $viewer): Builder
    {
        abort_unless($this->isAvailable(), 403);

        // Recheck the viewer in the same statement as every list or detail read.
        $genderExpr = "COALESCE(review.test_gender, CASE WHEN users.is_verified = 1 AND users.gender IN ('male', 'female') THEN users.gender END)";
        $gender = $this->eligibleUsers()->whereKey($viewer->id)->selectRaw($genderExpr);

        return $this->eligibleUsers()
            ->whereKeyNot($viewer->id)
            ->whereRaw("{$genderExpr} != ({$gender->toSql()})", $gender->getBindings());
    }

    /** @return Builder<User> */
    private function eligibleUsers(): Builder
    {
        $latestReview = KycVerification::select('id')->whereColumn('user_id', 'users.id')->latest('id')->limit(1);
        $cutoff = User::ageCalendarDate()->subYearsNoOverflow(User::MINIMUM_AGES_BY_ROLE['candidate']);
        $genderExpr = "COALESCE(review.test_gender, CASE WHEN users.is_verified = 1 AND users.gender IN ('male', 'female') THEN users.gender END)";

        return User::query()->participants()
            ->join('kyc_verifications as review', 'review.user_id', '=', 'users.id')
            ->join('cv_publications as cv', 'cv.user_id', '=', 'users.id')
            ->whereNotNull('users.email_verified_at')
            ->where('users.is_blocked', false)
            ->where(fn (Builder $q) => $q->whereNull('users.suspended_until')->orWhere('users.suspended_until', '<=', now()))
            ->whereDate('users.date_of_birth', '<=', $cutoff)
            ->where('users.phone_number', '!=', '')
            ->where('users.location', '!=', '')
            ->where('review.id', $latestReview)
            ->where('review.status', 'approved')
            ->whereNotNull('review.reviewed_by')
            ->whereRaw("{$genderExpr} IN ('male', 'female')")
            ->whereColumn('cv.published_at', '>=', 'review.reviewed_at')
            ->where('cv.publication_version', '>', 0)
            ->whereNull('cv.withdrawn_at')
            ->whereIn('cv.snapshot->answers->maritalStatus', CvPublicationContentValidator::fields()['maritalStatus']['options'])
            ->where('cv.snapshot->authorized_visibility->displayName', 'catalog');
    }

    public function catalogIdentity(User $viewer, CvPublication $publication): ?string
    {
        $name = $publication->snapshot['profile']['displayName'] ?? null;

        return is_string($name) ? $name : null;
    }
}
