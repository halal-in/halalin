<?php

namespace App\Policies;

use App\Models\Interest;
use App\Models\User;

class InterestPolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return false;
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, Interest $interest): bool
    {
        return $user->id === $interest->sender_id
            || $user->id === $interest->receiver_id;
    }

    public function approveStage4(User $user, Interest $interest): bool
    {
        return ($user->id === $interest->sender_id || $user->id === $interest->receiver_id)
            && $interest->current_stage === 4
            && $interest->status === 'LANJUT';
    }

    public function pause(User $user, Interest $interest): bool
    {
        return ($user->id === $interest->sender_id || $user->id === $interest->receiver_id)
            && $interest->status !== 'BERHENTI';
    }

    public function terminate(User $user, Interest $interest): bool
    {
        return ($user->id === $interest->sender_id || $user->id === $interest->receiver_id)
            && $interest->status !== 'BERHENTI';
    }
}
