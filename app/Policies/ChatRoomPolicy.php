<?php

namespace App\Policies;

use App\Actions\Taaruf\CaseAssignments;
use App\Models\ChatRoom;
use App\Models\User;
use App\Models\UserBlock;

class ChatRoomPolicy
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
    public function view(User $user, ChatRoom $chatRoom): bool
    {
        $chatRoom->loadMissing('interest');
        $interest = $chatRoom->interest;

        if (! $interest) {
            return false;
        }

        $isCandidate = in_array($user->id, [
            $interest->sender_id,
            $interest->receiver_id,
        ], true);

        if ($isCandidate) {
            return true;
        }

        return CaseAssignments::wards($interest, $user)->isNotEmpty();
    }

    public function sendMessage(User $user, ChatRoom $room): bool
    {
        if ($room->status !== 'unlocked') {
            return false;
        }

        $room->loadMissing('interest');
        $interest = $room->interest;

        if (! $interest) {
            return false;
        }

        $hasBlock = UserBlock::query()
            ->where(function ($query) use ($interest) {
                $query->where('blocker_id', $interest->sender_id)
                    ->where('blocked_id', $interest->receiver_id);
            })
            ->orWhere(function ($query) use ($interest) {
                $query->where('blocker_id', $interest->receiver_id)
                    ->where('blocked_id', $interest->sender_id);
            })
            ->exists();

        if ($hasBlock) {
            return false;
        }

        if (CaseAssignments::bound($interest) && ($interest->status !== 'LANJUT' || ! CaseAssignments::current($interest))) {
            return false;
        }
      
        $stage = (int) $interest->current_stage;

        $isCandidate = in_array($user->id, [
            $interest->sender_id,
            $interest->receiver_id,
        ], true);

        $isGuardian = CaseAssignments::wards($interest, $user)->isNotEmpty();

        // tahap 2: hanya kedua wali yang boleh mengirim chat
        if ($stage === 2) {
            return $isGuardian;
        }

        // tahap 3 & 4: hanya kedua pelaku taaruf (wali hanya menyimak)
        if (in_array($stage, [3, 4], true)) {
            return $isCandidate;
        }

        return false;
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return false;
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, ChatRoom $chatRoom): bool
    {
        return false;
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, ChatRoom $chatRoom): bool
    {
        return false;
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, ChatRoom $chatRoom): bool
    {
        return false;
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, ChatRoom $chatRoom): bool
    {
        return false;
    }
}
