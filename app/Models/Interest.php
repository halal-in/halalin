<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Interest extends Model
{
    protected $fillable = [
        'sender_id',
        'receiver_id',
        'status', // 'JEDA', 'LANJUT', 'BERHENTI'
        'current_stage',
        'sender_approved_at',
        'receiver_approved_at',
        'sender_guardian_approved_at',
        'receiver_guardian_approved_at',
        'serious_proposed_at',
        'end_reason',
        'stage4_sender_approved_at',
        'stage4_receiver_approved_at',
        'stage4_sender_guardian_approved_at',
        'stage4_receiver_guardian_approved_at',
    ];

    protected $casts = [
        'sender_approved_at' => 'datetime',
        'receiver_approved_at' => 'datetime',
        'sender_guardian_approved_at' => 'datetime',
        'receiver_guardian_approved_at' => 'datetime',
    ];

    protected function casts(): array
    {
        return [
            'current_stage' => 'integer',
            'sender_approved_at' => 'datetime',
            'receiver_approved_at' => 'datetime',
            'sender_guardian_approved_at' => 'datetime',
            'receiver_guardian_approved_at' => 'datetime',
            'serious_proposed_at' => 'datetime',
            'stage4_sender_approved_at' => 'datetime',
            'stage4_receiver_approved_at' => 'datetime',
            'stage4_sender_guardian_approved_at' => 'datetime',
            'stage4_receiver_guardian_approved_at' => 'datetime',
        ];
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'receiver_id');
    }

    public function chatRoom()
    {
        return $this->hasOne(ChatRoom::class);
    }

    public function isFourPartyApproved(): bool
    {
        return !is_null($this->sender_approved_at)
            && !is_null($this->receiver_approved_at)
            && !is_null($this->sender_guardian_approved_at)
            && !is_null($this->receiver_guardian_approved_at);
    }

    public function isStage4FourPartyApproved(): bool
    {
        return !is_null($this->stage4_sender_approved_at)
            && !is_null($this->stage4_receiver_approved_at)
            && !is_null($this->stage4_sender_guardian_approved_at)
            && !is_null($this->stage4_receiver_guardian_approved_at);
    }
}