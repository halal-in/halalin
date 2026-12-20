<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'user_id',
    'storage_path',
    'mime_type',
    'is_primary',
    'replaced_at',
])]
class UserPhoto extends Model
{
    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
            'replaced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function grants(): HasMany
    {
        return $this->hasMany(PhotoAccessGrant::class, 'photo_id');
    }
}
