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
    'nik_hash', 'verification_method', 'blur_score_ktp', 'blur_score_selfie',
    'auto_check_notes', 'ocr_extracted_data', 'watermarked_at',
])]
class KycVerification extends Model
{
    protected function casts(): array
    {
        return [
            'is_priority' => 'boolean',
            'checklist' => 'array',
            'reviewed_at' => 'datetime',
            'auto_check_notes' => 'array',
            'ocr_extracted_data' => 'array',
            'watermarked_at' => 'datetime',
            'blur_score_ktp' => 'float',
            'blur_score_selfie' => 'float',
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
        if (! config('team_testing.synthetic_identity') || $this->status !== 'approved'
            || $this->reviewed_by === null || $this->reviewed_at === null) {
            return null;
        }

        if (in_array($this->test_gender, ['male', 'female'], true)) {
            return $this->test_gender;
        }

        $userGender = $this->user?->is_verified ? $this->user->gender : null;

        return in_array($userGender, ['male', 'female'], true) ? $userGender : null;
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
