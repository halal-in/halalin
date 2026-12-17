<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'reporter_id', 'reported_id', 'reason',
    // Panel Moderator
    'category', 'urgency', 'status', 'chat_room_id', 'evidence_url',
    'sanction', 'sanction_days', 'resolution_note', 'handled_by', 'resolved_at',
    // BrandyKeun
    'other_reason', 'evidence_messages',
])]
class UserReport extends Model
{
    /** Higher = more urgent (FR-18: reports sorted by danger level). */
    public const URGENCY_RANK = ['kritis' => 4, 'tinggi' => 3, 'sedang' => 2, 'rendah' => 1];

    /** Statuses that still need a moderator. */
    public const OPEN_STATUSES = ['open', 'investigation', 'escalated'];

    protected function casts(): array
    {
        return [
            'resolved_at' => 'datetime',
            'evidence_messages' => 'array',
        ];
    }

    public function chatRoom(): BelongsTo
    {
        return $this->belongsTo(ChatRoom::class);
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    /**
     * Pengguna yang dilaporkan.
     */
    public function reported(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_id');
    }
}
