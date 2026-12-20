<?php

namespace App\Actions;

use App\Actions\Taaruf\CaseAssignments;
use App\Models\PendampingAssociation;
use App\Models\PendampingInvitation;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;

class TerminatePendampingAssociation
{
    private const STALE = 'This assignment is no longer current for this account.';

    private const FAILED = 'The assignment could not be terminated. Try again.';

    public function handle(User $account, int $assignmentId): void
    {
        abort_unless(Config::boolean('pendamping.termination_enabled'), 503, 'Association termination is currently unavailable.');

        try {
            $observed = PendampingAssociation::query()->whereKey($assignmentId)
                ->where(fn ($query) => $query->where('participant_id', $account->id)->orWhere('pendamping_id', $account->id))
                ->first();
            abort_if($observed === null, 409, self::STALE);

            DB::transaction(function () use ($account, $observed): void {
                if (DB::getDriverName() === 'sqlite') {
                    // Acquire SQLite write protection before reading transaction state.
                    DB::table('pendamping_associations')->where('id', $observed->id)->update(['id' => $observed->id]);
                }

                $accountIds = [$observed->participant_id, $observed->pendamping_id];
                sort($accountIds, SORT_NUMERIC);
                foreach (array_unique($accountIds) as $id) {
                    User::query()->whereKey($id)->lockForUpdate()->first(['id']);
                }

                $current = PendampingAssociation::query()->whereKey($observed->id)
                    ->where('participant_id', $observed->participant_id)
                    ->where('pendamping_id', $observed->pendamping_id)
                    ->lockForUpdate()->first();
                abort_if($current === null, 409, self::STALE);
                CaseAssignments::pauseFor($current);
                abort_unless($current->delete(), 503, self::FAILED);

                if ($current->participant_id === $account->id) {
                    PendampingInvitation::query()->whereKey($current->participant_id)->delete();
                }
            }, 3);
        } catch (QueryException) {
            abort(503, self::FAILED);
        }
    }
}
