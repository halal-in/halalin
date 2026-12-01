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
