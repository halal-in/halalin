<?php

namespace App\Support;

use App\Domain\Directory\DirectoryEligibility;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Models\CvPublication;
use App\Models\KycVerification;
use App\Models\User;

class AccountProgress
{
    /**
     * @return array<string, bool|int|string|null>|null
     */
    public static function for(User $owner): ?array
    {
        $role = $owner->accountRole();
        if ($role !== 'candidate' && $role !== 'guardian') {
            return null;
        }

        $emailConfirmed = $owner->hasVerifiedEmail();
        $canEditCv = $emailConfirmed && EnsurePrivateCvAuthor::allows($owner);
        $canManagePendamping = PendampingInvitationEligibility::permits($owner, $role);

        $profileComplete = null;
        if ($emailConfirmed) {
            $profileComplete = collect($owner->requiredOnboardingProfileFields())
                ->every(fn (string $field): bool => filled($owner->getAttribute($field)));
        }

        $account = [
            'role' => $role,
            'emailConfirmed' => $emailConfirmed,
            'profileComplete' => $profileComplete,
        ];

        if ($role === 'guardian') {
            return $account + [
                'assignmentCount' => $canManagePendamping ? $owner->pendampingAssignments()->count() : null,
            ];
        }

        return $account + [
            'privateCv' => match (true) {
                ! $canEditCv => 'unavailable',
                $owner->cvDraft()->exists() => 'saved',
                default => 'not_started',
            },
            'cvPublished' => $canEditCv && CvPublication::query()->whereBelongsTo($owner, 'user')
                ->whereNotNull('published_at')->whereNull('withdrawn_at')->exists(),
            'invitation' => $canManagePendamping
                ? ($owner->pendampingInvitation()->first(['expires_at'])?->status() ?? 'none')
                : 'unavailable',
            'association' => $canManagePendamping
                ? ($owner->pendampingAssociation()->first()?->eligibilityStatus() ?? 'none')
                : 'unavailable',
        ];
    }

    /**
     * The first unfinished onboarding step, for pages that are still empty.
     *
     * @return array{step: 'profile'|'kyc'|'kyc_pending'|'kyc_rejected'|'cv', url: string}|null
     */
    public static function onboardingPrompt(User $owner): ?array
    {
        $role = $owner->accountRole();
        if ($role !== 'candidate' && $role !== 'guardian') {
            return null;
        }

        $profileComplete = collect($owner->requiredOnboardingProfileFields())
            ->every(fn (string $field): bool => filled($owner->getAttribute($field)));
        if (! $profileComplete) {
            return ['step' => 'profile', 'url' => route('profile.edit', absolute: false)];
        }
        if ($role === 'guardian') {
            return null;
        }

        $review = KycVerification::query()->where('user_id', $owner->id)->latest('id')->first();
        if (! $review?->isFinallyApproved()) {
            $step = match ($review?->status) {
                null => 'kyc',
                'rejected', 'reupload' => 'kyc_rejected',
                default => 'kyc_pending',
            };
            // Test identities are submitted from the profile page.
            $url = $owner->testIdentityStatus() === null ? 'brandykeun.kyc.show' : 'profile.edit';

            return ['step' => $step, 'url' => route($url, absolute: false)];
        }

        $published = CvPublication::query()->whereBelongsTo($owner, 'user')
            ->whereNotNull('published_at')->whereNull('withdrawn_at')->exists();

        return $published ? null : ['step' => 'cv', 'url' => route('cv.edit', absolute: false)];
    }

    public static function isOnboardingComplete(User $owner): bool
    {
        $role = $owner->accountRole();

        if ($role === 'candidate') {
            return app(DirectoryEligibility::class)->canView($owner);
        }

        if ($role === 'guardian') {
            if (! $owner->hasVerifiedEmail()) {
                return false;
            }

            return collect($owner->requiredOnboardingProfileFields())
                ->every(fn (string $field): bool => filled($owner->getAttribute($field)));
        }

        return true;
    }

    public static function homeRoute(User $owner): string
    {
        $role = $owner->accountRole();

        if ($role === 'candidate') {
            return self::isOnboardingComplete($owner) ? 'directory.index' : 'onboarding';
        }

        if ($role === 'guardian') {
            return self::isOnboardingComplete($owner) ? 'guardian.portal' : 'onboarding';
        }

        if ($owner->isModerator()) {
            return 'admin.dashboard';
        }

        return 'home';
    }
}
