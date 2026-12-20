<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    protected $fillable = [
        'room_id',
        'sender_id',
        'sender_role',
        'content',
        'is_encrypted',
        'iv',
        'key_version',
        'ciphertext_sha256',
    ];

    protected function casts(): array
    {
        return [
            'is_encrypted' => 'boolean',
            'key_version' => 'integer',
        ];
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(ChatRoom::class, 'room_id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
