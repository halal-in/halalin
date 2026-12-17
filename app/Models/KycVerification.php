<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'test_gender', 'user_id', 'NIK', 'ktp_url', 'selfie_photo_url',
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

    public function scopeForPanel(Builder $query): void
    {
        if (! config('team_testing.synthetic_identity')) {
            $query->whereNull('test_gender');
        }
    }

    public function approvedTestGender(): ?string
    {
        return config('team_testing.synthetic_identity') && $this->status === 'approved'
            && $this->reviewed_by !== null && $this->reviewed_at !== null
            && in_array($this->test_gender, ['male', 'female'], true)
            ? $this->test_gender : null;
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
