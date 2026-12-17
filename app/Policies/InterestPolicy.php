<?php

namespace App\Policies;

use App\Actions\Taaruf\CaseAssignments;
use App\Domain\Directory\ParticipantDirectoryEligibility;
use App\Models\Interest;
use App\Models\User;

class InterestPolicy
{
    public function viewAny(User $user): bool
    {
        return false;
    }

    /**
     * Kandidat (sender/receiver) maupun wali dari kedua belah pihak dapat melihat interest.
     */
    public function view(User $user, Interest $interest): bool
    {
        if (in_array($user->id, [$interest->sender_id, $interest->receiver_id], true)) {
            return true;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    public function approveStage4(User $user, Interest $interest): bool
    {
        return ($user->id === $interest->sender_id || $user->id === $interest->receiver_id)
            && CaseAssignments::current($interest)
            && $interest->current_stage === 4
            && $interest->status === 'LANJUT';
    }

    public function pause(User $user, Interest $interest): bool
    {
        if ($interest->status === Interest::STATUS_BERHENTI || ! CaseAssignments::current($interest)
            || (CaseAssignments::bound($interest) && $interest->current_stage < 2)) {
            return false;
        }

        $isCandidate = in_array($user->id, [$interest->sender_id, $interest->receiver_id], true);

        return $isCandidate || $this->isGuardianOfInterest($user, $interest);
    }

    /**
     * Baik kandidat maupun wali yang terlibat dapat menghentikan proses taaruf jika belum BERHENTI.
     */
    public function terminate(User $user, Interest $interest): bool
    {
        if ($interest->status === Interest::STATUS_BERHENTI) {
            return false;
        }

        $isCandidate = in_array($user->id, [$interest->sender_id, $interest->receiver_id], true);

        return $isCandidate || $this->isGuardianOfInterest($user, $interest);
    }

    public function approve(User $user, Interest $interest): bool
    {
        if ($interest->status === Interest::STATUS_BERHENTI) {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    public function advanceStage(User $user, Interest $interest): bool
    {
        if ($interest->status === Interest::STATUS_BERHENTI) {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    public function sendGuidance(User $user, Interest $interest): bool
    {
        if ($interest->status !== Interest::STATUS_LANJUT) {
            return false;
        }

        return $this->isGuardianOfInterest($user, $interest);
    }

    public function create(User $user): bool
    {
        return app(ParticipantDirectoryEligibility::class)->canView($user);
    }

    public function viewAsCandidate(User $user, Interest $interest): bool
    {
        return in_array($user->id, [$interest->sender_id, $interest->receiver_id], true);
    }

    public function respond(User $user, Interest $interest): bool
    {
        return $user->id === $interest->receiver_id
            && $interest->isAwaitingResponse()
            && ! $interest->isResponseExpired();
    }

    public function cancel(User $user, Interest $interest): bool
    {
        return $user->id === $interest->sender_id
            && $interest->isAwaitingResponse()
            && ! $interest->isResponseExpired();
    }

    private function isGuardianOfInterest(User $user, Interest $interest): bool
    {
        return CaseAssignments::wards($interest, $user)->isNotEmpty();
    }
}
