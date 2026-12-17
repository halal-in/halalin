<?php

namespace App\Support;

use App\Models\User;

class PendampingInvitationEligibility
{
    /** @param 'candidate'|'guardian' $role */
    public static function permits(User $account, string $role): bool
    {
        $age = $account->age;

        return $account->accountRole() === $role
            && $account->hasVerifiedEmail()
            && ! $account->isSanctioned()
            && (! is_numeric($age) || (int) $age >= User::MINIMUM_AGES_BY_ROLE[$role]);
    }
}
