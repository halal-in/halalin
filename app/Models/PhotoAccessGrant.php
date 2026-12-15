<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'photo_id',
    'owner_id',
    'recipient_id',
    'interest_id',
    'status',
    'confirmed_by_pendamping_id',
    'confirmed_at',
    'revoked_at',
    'revoked_reason',
])]
class PhotoAccessGrant extends Model
{
    protected function casts(): array
    {
        return [
            'confirmed_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public function photo(): BelongsTo
    {
        return $this->belongsTo(UserPhoto::class, 'photo_id');
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_id');
    }

    public function interest(): BelongsTo
    {
        return $this->belongsTo(Interest::class, 'interest_id');
    }

    public function confirmedByPendamping(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by_pendamping_id');
    }
}
