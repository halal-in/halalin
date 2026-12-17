<?php

namespace App\Actions\Taaruf;

use App\Domain\Directory\ParticipantDirectoryEligibility;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\PendampingAssociation;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

final class CaseAssignments
{
    public static function bound(Interest $case): bool
    {
        return $case->sender_assignment_id !== null || $case->receiver_assignment_id !== null;
    }

    /** A new proposal cannot use legacy ward links or inherit an earlier case. */
    public static function forProposal(User $sender, int $receiverId): ?Interest
    {
        $ids = [$sender->id, $receiverId];
        if (Guardian::whereIn('ward_user_id', $ids)->exists()) {
            return null;
        }

        $assignments = PendampingAssociation::whereIn('participant_id', $ids)->pluck('id', 'participant_id');
        $case = new Interest(['sender_id' => $sender->id, 'receiver_id' => $receiverId]);
        $case->sender_assignment_id = $assignments->get($sender->id);
        $case->receiver_assignment_id = $assignments->get($receiverId);

        return self::pair($case)->count() === 2 ? $case : null;
    }

    /** Called under the case and participant locks before accepting a new request. */
    public static function bindForAcceptance(Interest $case, User $sender, User $receiver): void
    {
        $assignments = PendampingAssociation::whereIn('participant_id', [$sender->id, $receiver->id])
            ->orderBy('id')->lockForUpdate()->get()->keyBy('participant_id');

        if (! self::bound($case) && $assignments->isEmpty()
            && ! $sender->kycVerifications()->whereNotNull('test_gender')->exists()
            && ! $receiver->kycVerifications()->whereNotNull('test_gender')->exists()) {
            return; // Existing legacy flow, with no account-level assignments.
        }

        $reject = fn () => throw ValidationException::withMessages([
            'interest' => 'Kedua kandidat harus memenuhi syarat dan memiliki pendamping aktif yang berbeda.',
        ]);
        if (! self::bound($case)) {
            if ($case->sender_guardian_approved_at || $case->receiver_guardian_approved_at || $case->chatRoom()->exists()
                || Guardian::whereIn('ward_user_id', [$sender->id, $receiver->id])->exists()) {
                $reject();
            }
            $case->sender_assignment_id = $assignments->get($sender->id)?->id;
            $case->receiver_assignment_id = $assignments->get($receiver->id)?->id;
        }

        $eligibility = app(ParticipantDirectoryEligibility::class);
        if (! self::bound($case) || ! self::current($case) || ! $eligibility->isAvailable()
            || ! $eligibility->discoverableUsers($sender)->whereKey($receiver->id)->exists()) {
            $reject();
        }
    }

    /** @return Collection<int, PendampingAssociation> */
    public static function pair(Interest $case): Collection
    {
        if (! config('team_testing.synthetic_identity') || ! $case->sender_assignment_id || ! $case->receiver_assignment_id) {
            return collect();
        }

        $pair = PendampingAssociation::with('pendamping.role')
            ->whereKey([$case->sender_assignment_id, $case->receiver_assignment_id])->get()->keyBy('participant_id');
        if ($pair->get($case->sender_id)?->id !== $case->sender_assignment_id
            || $pair->get($case->receiver_id)?->id !== $case->receiver_assignment_id
            || $pair->pluck('pendamping_id')->unique()->count() !== 2) {
            return collect();
        }

        foreach ($pair as $assignment) {
            $guardian = $assignment->pendamping;
            if (! $guardian || $guardian->role?->name !== 'guardian' || ! $guardian->hasVerifiedEmail()
                || $guardian->isSanctioned() || ! $guardian->date_of_birth
                || (int) $guardian->age < User::MINIMUM_AGES_BY_ROLE['guardian']
                || $guardian->kycVerifications()->latest('id')->first()?->approvedTestGender() === null) {
                return collect();
            }
        }

        return $pair;
    }

    public static function current(Interest $case): bool
    {
        return ! self::bound($case) || self::pair($case)->count() === 2;
    }

    /** @return Collection<int, int> */
    public static function wards(Interest $case, User $actor): Collection
    {
        if (! self::bound($case)) {
            return Guardian::wardIdsFor($actor->id)->intersect([$case->sender_id, $case->receiver_id])->values();
        }

        if (! $case->receiver_approved_at) {
            return collect();
        }

        return self::pair($case)->where('pendamping_id', $actor->id)->pluck('participant_id');
    }

    /** Retire the whole communication grant in the same transaction as replacement or termination. */
    public static function pauseFor(PendampingAssociation $assignment): void
    {
        $ids = Interest::where('status', '!=', Interest::STATUS_BERHENTI)
            ->where(fn ($q) => $q->where('sender_assignment_id', $assignment->id)
                ->orWhere('receiver_assignment_id', $assignment->id))
            ->orderBy('id')->lockForUpdate()->pluck('id');

        if ($ids->isNotEmpty()) {
            Interest::whereKey($ids)->update(['status' => Interest::STATUS_JEDA]);
            ChatRoom::whereIn('interest_id', $ids)->where('status', 'unlocked')->update(['status' => 'locked']);
        }
    }
}
