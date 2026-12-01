<?php

namespace App\Policies;

use App\Models\Guardian;
use App\Models\Interest;
use App\Models\User;

class InterestPolicy
{
    /**
     * Determine whether the user can view the interest.
     */
    public function view(User $user, Interest $interest): bool
    {
        if (in_array($user->id, [$interest->sender_id, $interest->receiver_id], true)) {
            return true;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    /**
     * Determine whether the guardian can approve the interest.
     */
    public function approve(User $user, Interest $interest): bool
    {
        if ($interest->status === 'BERHENTI') {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    /**
     * Determine whether the guardian can send guidance in the interest's chat room.
     */
    public function sendGuidance(User $user, Interest $interest): bool
    {
        if ($interest->status === 'BERHENTI') {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    /**
     * Determine whether the guardian can terminate the interest.
     */
    public function terminate(User $user, Interest $interest): bool
    {
        if ($interest->status === 'BERHENTI') {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    /**
     * Determine whether the user may send a new interest.
     */
    public function create(User $user): bool
    {
        return $user->role?->name === 'candidate'
            && $user->is_verified
            && ! $user->is_blocked;
    }

    /**
     * Determine whether the user can view the interest as one of its candidates.
     */
    public function viewAsCandidate(User $user, Interest $interest): bool
    {
        return in_array($user->id, [$interest->sender_id, $interest->receiver_id], true);
    }

    /**
     * Determine whether the receiver can still accept or decline the interest.
     */
    public function respond(User $user, Interest $interest): bool
    {
        return $user->id === $interest->receiver_id
            && $interest->isAwaitingResponse()
            && ! $interest->isResponseExpired();
    }

    /**
     * Determine whether the sender can still cancel the interest.
     */
    public function cancel(User $user, Interest $interest): bool
    {
        return $user->id === $interest->sender_id
            && $interest->isAwaitingResponse()
            && ! $interest->isResponseExpired();
    }

    /**
     * Check whether the user is a guardian of either candidate in the interest.
     */
    private function isGuardianOfInterest(User $user, Interest $interest): bool
    {
        return Guardian::where('user_id', $user->id)
            ->whereIn('ward_user_id', [$interest->sender_id, $interest->receiver_id])
            ->exists();
    }
}
