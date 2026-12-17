<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'room_id',
    'user_id',
    'key_version',
    'encrypted_room_key',
    'authorized_from',
    'revoked_at',
])]
class ChatRoomKey extends Model
{
    protected function casts(): array
    {
        return [
            'key_version' => 'integer',
            'authorized_from' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(ChatRoom::class, 'room_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
