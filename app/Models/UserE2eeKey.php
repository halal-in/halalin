<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id',
    'public_key_jwk',
    'key_fingerprint',
    'rotated_at',
])]
class UserE2eeKey extends Model
{
    protected $table = 'user_e2ee_keys';

    protected function casts(): array
    {
        return [
            'public_key_jwk' => 'array',
            'rotated_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
