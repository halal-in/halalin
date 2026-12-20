<?php

namespace App\Actions;

use App\Actions\Taaruf\CaseAssignments;
use App\Models\PendampingAssociation;
use App\Models\PendampingInvitation;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use App\Support\PendampingInvitationEligibility;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use SensitiveParameter;

class RedeemPendampingInvitation
{
    public const UNAVAILABLE = 'This invitation is unavailable for this account.';

    public function __construct(private readonly PendampingInvitationCredentials $credentials) {}

    public function canRegister(#[SensitiveParameter] string $code, #[SensitiveParameter] string $email): bool
    {
        $invitation = $this->findInvitation($this->credentials->digest($code));

        return $invitation !== null && $this->validForEmail($invitation, $email)
            && $invitation->participant !== null
            && PendampingInvitationEligibility::permits($invitation->participant, 'candidate');
    }

    public function accept(User $account, #[SensitiveParameter] string $code): PendampingAssociation
    {
        abort_unless(PendampingInvitationEligibility::permits($account, 'guardian'), 403, 'This account cannot accept Pendamping invitations.');
        $digest = $this->credentials->digest($code);

        try {
            for ($attempt = 0; $attempt < 3; $attempt++) {
                $invitation = $this->findInvitation($digest);
                abort_if($invitation === null, 422, self::UNAVAILABLE);

                $observedAssignment = PendampingAssociation::query()
                    ->where('participant_id', $invitation->participant_id)->first();
                $assignment = DB::transaction(
                    fn () => $this->acceptUnderLock($invitation->participant_id, $account->id, $observedAssignment, $digest),
                    3,
                );

                if ($assignment !== null) {
                    return $assignment;
                }
            }
        } catch (QueryException) {
            abort(503, 'The invitation could not be accepted. Try again.');
        }

        abort(503, 'The invitation could not be accepted. Try again.');
    }

    private function acceptUnderLock(
        int $participantId,
        int $recipientId,
        ?PendampingAssociation $observedAssignment,
        #[SensitiveParameter] string $digest,
    ): ?PendampingAssociation {
        if (DB::getDriverName() === 'sqlite') {
            // Obtain SQLite's write lock before any reads in this transaction.
            DB::table('pendamping_invitations')
                ->where('participant_id', $participantId)
                ->where('credential_digest', $digest)
                ->update(['credential_digest' => $digest]);
        }

        $accountIds = [$participantId, $recipientId];
        if ($observedAssignment !== null) {
            $accountIds[] = $observedAssignment->pendamping_id;
        }
        sort($accountIds, SORT_NUMERIC);

        $locked = [];
        foreach (array_unique($accountIds) as $id) {
            $locked[$id] = User::query()->whereKey($id)->lockForUpdate()->first();
        }

        $recipient = $locked[$recipientId];
        abort_if($recipient === null || ! PendampingInvitationEligibility::permits($recipient, 'guardian'), 403, 'This account cannot accept Pendamping invitations.');
        $participant = $locked[$participantId];
        $invitation = PendampingInvitation::query()->whereKey($participantId)
            ->where('credential_digest', $digest)->lockForUpdate()->first();
        abort_if(
            $participant === null || $invitation === null
                || ! PendampingInvitationEligibility::permits($participant, 'candidate')
                || ! $this->validForEmail($invitation, $recipient->email)
                || $this->hasAmbiguousEmail($recipient),
            422,
            self::UNAVAILABLE,
        );

        $current = $participant->pendampingAssociation()->lockForUpdate()->first();
        if ($current?->id !== $observedAssignment?->id || $current?->pendamping_id !== $observedAssignment?->pendamping_id) {
            // Discover the new assignment before locking the relevant accounts again.
            return null;
        }

        $occupied = $recipient->pendampingAssignments()->where('participant_id', '<>', $participantId)->count();
        abort_if($occupied >= Config::integer('pendamping.capacity'), 409, 'This Pendamping account is at capacity.');

        $acceptedAt = now('UTC');
        abort_unless($invitation->expires_at->isAfter($acceptedAt), 422, self::UNAVAILABLE);
        if ($current !== null) {
            CaseAssignments::pauseFor($current);
            abort_unless($current->delete(), 503, 'The invitation could not be accepted. Try again.');
        }
        $assignment = $participant->pendampingAssociation()->create([
            'pendamping_id' => $recipientId,
            'accepted_at' => $acceptedAt,
        ]);
        abort_unless($assignment->exists && $invitation->delete(), 503, 'The invitation could not be accepted. Try again.');

        return $assignment;
    }

    private function findInvitation(#[SensitiveParameter] string $digest): ?PendampingInvitation
    {
        return PendampingInvitation::query()->where('credential_digest', $digest)->first();
    }

    private function validForEmail(PendampingInvitation $invitation, #[SensitiveParameter] string $email): bool
    {
        return $invitation->expires_at->isFuture()
            && hash_equals($invitation->recipient_email_fingerprint, $this->credentials->fingerprint($email));
    }

    private function hasAmbiguousEmail(User $recipient): bool
    {
        $email = Str::lower(trim($recipient->email));
        $otherAccounts = User::query()->whereKeyNot($recipient->id);

        if (DB::getDriverName() === 'sqlite') {
            // SQLite's built-in lower() only folds ASCII, so also compare non-ASCII legacy addresses.
            return $otherAccounts->where(fn ($query) => $query
                ->whereRaw('LOWER(TRIM(email)) = ?', [$email])
                ->orWhereRaw('length(CAST(email AS BLOB)) > length(email)'))
                ->select('email')->cursor()
                ->contains(fn (User $account) => Str::lower(trim($account->email)) === $email);
        }

        return $otherAccounts->whereRaw('LOWER(TRIM(email)) = ?', [$email])->exists();
    }
}
