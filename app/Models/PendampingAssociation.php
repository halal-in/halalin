<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $pendamping_id
 * @property int $participant_id
 * @property CarbonImmutable $accepted_at
 */
#[Fillable(['pendamping_id', 'accepted_at'])]
class PendampingAssociation extends Model
{
    public $timestamps = false;

    public function eligibilityStatus(): string
    {
        foreach (['candidate' => $this->participant, 'guardian' => $this->pendamping] as $role => $account) {
            if (! $account || $account->role?->name !== $role || ! $account->hasVerifiedEmail()
                || $account->isSanctioned() || ! $account->date_of_birth
                || (int) $account->age < User::MINIMUM_AGES_BY_ROLE[$role]
                || $account->kycVerifications()->latest('id')->first()?->approvedTestGender() === null) {
                return 'pending_eligibility';
            }
        }

        return 'eligible';
    }

    protected function casts(): array
    {
        return ['accepted_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function participant(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function pendamping(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
