<?php

namespace App\Support;

use App\Http\Middleware\EnsurePrivateCvAuthor;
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
            'invitation' => $canManagePendamping
                ? ($owner->pendampingInvitation()->first(['expires_at'])?->status() ?? 'none')
                : 'unavailable',
            'association' => $canManagePendamping
                ? ($owner->pendampingAssociation()->first()?->eligibilityStatus() ?? 'none')
                : 'unavailable',
        ];
    }
}
