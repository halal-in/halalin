<?php

namespace App\Services\Brandykeun;

use App\Models\ChatRoom;
use App\Models\Guardian;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Resolves active pendamping (guardian) relationships across both Khaslana (`guardians`)
 * and Marinasi (`pendamping_associations`) storage tables.
 */
class ActivePendampingResolver
{
    /**
     * Return unique user IDs of active pendamping/guardians supervising the given participant.
     *
     * @return list<int>
     */
    public function guardianUserIdsFor(int $participantId): array
    {
        $ids = Guardian::query()
            ->where('ward_user_id', $participantId)
            ->pluck('user_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if (Schema::hasTable('pendamping_associations')) {
            $marinasiIds = DB::table('pendamping_associations')
                ->where('participant_id', $participantId)
                ->pluck('pendamping_id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $ids = array_merge($ids, $marinasiIds);
        }

        return array_values(array_unique(array_filter($ids, fn (int $id) => $id > 0)));
    }

    /**
     * Return unique participant user IDs supervised by the given pendamping.
     *
     * @return list<int>
     */
    public function wardUserIdsFor(int $pendampingId): array
    {
        $ids = Guardian::query()
            ->where('user_id', $pendampingId)
            ->pluck('ward_user_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        if (Schema::hasTable('pendamping_associations')) {
            $marinasiIds = DB::table('pendamping_associations')
                ->where('pendamping_id', $pendampingId)
                ->pluck('participant_id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $ids = array_merge($ids, $marinasiIds);
        }

        return array_values(array_unique(array_filter($ids, fn (int $id) => $id > 0)));
    }

    public function isActivePendampingOf(int $pendampingId, int $participantId): bool
    {
        return in_array($pendampingId, $this->guardianUserIdsFor($participantId), true);
    }

    /**
     * Return all authorized human user IDs for a 4-member room (both candidates + both guardians).
     *
     * @return list<int>
     */
    public function authorizedRoomMemberIds(ChatRoom $room): array
    {
        $room->loadMissing('interest');
        $interest = $room->interest;

        if (! $interest) {
            return [];
        }

        $members = array_merge(
            [(int) $interest->sender_id, (int) $interest->receiver_id],
            $this->guardianUserIdsFor((int) $interest->sender_id),
            $this->guardianUserIdsFor((int) $interest->receiver_id),
        );

        return array_values(array_unique(array_filter($members, fn (int $id) => $id > 0)));
    }
}
