<?php

namespace App\Domain\Cv;

use App\Models\User;

final class TestCvPublicationAuthority implements CvPublicationAuthority
{
    public function __construct(private readonly array $reviewedProfile) {}

    public static function enabled(): bool
    {
        return config('team_testing.cv_publication') && config('team_testing.synthetic_identity');
    }

    public static function maximums(): array
    {
        abort_unless(self::enabled(), 503);

        $limits = array_fill_keys(array_keys(CvPublicationContentValidator::fields()), 'owner_only');

        return array_replace($limits, [
            'displayName' => 'catalog',
            'city' => 'catalog',
            'education' => 'catalog',
            'occupation' => 'catalog',
        ]);
    }

    public function authorizePublication(User $owner): array
    {
        $this->authorizeWithdrawal($owner);
        abort_unless($owner->date_of_birth && (int) $owner->age >= User::MINIMUM_AGES_BY_ROLE['candidate']
            && filled($owner->phone_number) && filled($owner->location)
            && $owner->kycVerifications()->latest('id')->lockForUpdate()->first()?->approvedTestGender() !== null, 403);

        if ($this->reviewedProfile['displayName'] !== $owner->name || $this->reviewedProfile['city'] !== $owner->location) {
            throw new CvPublicationConflict('Profile changed.');
        }

        return self::maximums();
    }

    public function authorizeWithdrawal(User $owner): void
    {
        abort_unless(self::enabled() && $owner->isParticipant() && $owner->hasVerifiedEmail() && ! $owner->isSanctioned(), 403);
    }
}
