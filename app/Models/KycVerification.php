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

    /**
     * Final approval: a moderator decision, or the automatic evaluation.
     * A submission waiting for manual review ('pending') never counts.
     * Keep in step with whereFinallyApproved().
     */
    public function isFinallyApproved(): bool
    {
        return $this->status === 'approved' && $this->reviewed_at !== null
            && ($this->reviewed_by !== null || $this->verification_method === 'auto');
    }

    /**
     * Query form of isFinallyApproved() for a kyc_verifications table or alias.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     * @return Builder<TModel>
     */
    public static function whereFinallyApproved(Builder $query, string $table): Builder
    {
        return $query->where("{$table}.status", 'approved')
            ->whereNotNull("{$table}.reviewed_at")
            ->where(fn (Builder $by) => $by->whereNotNull("{$table}.reviewed_by")
                ->orWhere("{$table}.verification_method", 'auto'));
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
