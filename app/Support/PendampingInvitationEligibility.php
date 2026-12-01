<?php

namespace App\Support;

use App\Models\User;

class PendampingInvitationEligibility
{
    /** @param 'user'|'wali' $role */
    public static function permits(User $account, string $role): bool
    {
        $age = $account->age;

        return $account->role?->name === $role
            && $account->hasVerifiedEmail()
            && ! $account->is_blocked
            && (! is_numeric($age) || (int) $age >= User::MINIMUM_AGES_BY_ROLE[$role]);
    }
}
