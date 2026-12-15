<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id', 'NIK', 'ktp_url', 'selfie_photo_url',
    'status', 'is_priority', 'ocr_score', 'liveness_score', 'face_match_score',
    'checklist', 'review_note', 'reviewed_by', 'reviewed_at',
])]
class KycVerification extends Model
{
    protected function casts(): array
    {
        return [
            'is_priority' => 'boolean',
            'checklist' => 'array',
            'reviewed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
