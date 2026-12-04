<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $participant_id
 * @property string $credential_digest
 * @property string $recipient_email_fingerprint
 * @property CarbonImmutable $created_at
 * @property CarbonImmutable $expires_at
 */
#[Fillable(['recipient_email_fingerprint', 'credential_digest', 'created_at', 'expires_at'])]
#[Hidden(['recipient_email_fingerprint', 'credential_digest'])]
class PendampingInvitation extends Model
{
    protected $primaryKey = 'participant_id';

    public $incrementing = false;

    public $timestamps = false;

    /** @return 'outstanding'|'expired' */
    public function status(): string
    {
        return $this->expires_at->isFuture() ? 'outstanding' : 'expired';
    }

    protected function casts(): array
    {
        return [
            'created_at' => 'immutable_datetime',
            'expires_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function participant(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
