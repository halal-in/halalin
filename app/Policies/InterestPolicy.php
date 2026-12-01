<?php

namespace App\Policies;

<<<<<<< HEAD
=======
use App\Models\Guardian;
>>>>>>> fe603f4896480f4120d99d72107843078b787ea8
use App\Models\Interest;
use App\Models\User;

class InterestPolicy
{
    /**
<<<<<<< HEAD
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
=======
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
     * Check whether the user is a guardian of either candidate in the interest.
     */
    private function isGuardianOfInterest(User $user, Interest $interest): bool
    {
        return Guardian::where('user_id', $user->id)
            ->whereIn('ward_user_id', [$interest->sender_id, $interest->receiver_id])
            ->exists();
>>>>>>> fe603f4896480f4120d99d72107843078b787ea8
    }
}
