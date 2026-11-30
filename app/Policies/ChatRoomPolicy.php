<?php

namespace App\Policies;

use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\User;
use Illuminate\Auth\Access\Response;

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
        $interest = $chatRoom->interest;

        $isCandidate = in_array($user->id, [
            $interest->sender_id,
            $interest->receiver_id,
        ]);

        if ($isCandidate) {
            return true;
        }

        return Guardian::where('user_id', $user->id)
            ->whereIn('ward_user_id', [$interest->sender_id, $interest->receiver_id])
            ->exists();
    }

    public function sendMessage(User $user, ChatRoom $room): bool
    {
        if ($room->status !== 'unlocked') {
            return false;
        }

        $interest = $room->interest;
        $stage = (int) $interest->current_stage;

        $isCandidate = in_array($user->id, [
            $interest->sender_id,
            $interest->receiver_id,
        ]);

        $isGuardian = Guardian::where('user_id', $user->id)
            ->whereIn('ward_user_id', [$interest->sender_id, $interest->receiver_id])
            ->exists();

        // tahap 2: hanya kedua wali yang boleh mengirim chat
        if ($stage === 2) {
            return $isGuardian;
        }

        // tahap 3 & 4: hanya kedua pelaku taaruf (wali hanya menyimak)
        if (in_array($stage, [3, 4])) {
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
