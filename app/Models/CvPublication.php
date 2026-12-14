<?php

namespace App\Models;

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationContentValidator;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @phpstan-import-type AudienceMap from CvPublicationContentValidator
 * @phpstan-import-type Snapshot from CvPublicationContentValidator
 *
 * @property Snapshot|null $snapshot
 * @property AudienceMap $desired_visibility
 * @property AudienceMap $visibility_restrictions
 * @property int $publication_version
 * @property CarbonImmutable|null $published_at
 * @property CarbonImmutable|null $withdrawn_at
 */
#[Hidden(['snapshot', 'desired_visibility', 'visibility_restrictions', 'user'])]
class CvPublication extends Model
{
    protected $attributes = [
        'desired_visibility' => '{}',
        'visibility_restrictions' => '{}',
        'publication_version' => 0,
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'snapshot' => 'array',
            'desired_visibility' => 'array',
            'visibility_restrictions' => 'array',
            'publication_version' => 'integer',
            'published_at' => 'immutable_datetime',
            'withdrawn_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Token for explicitly reviewed publication, withdrawal, and preference state. */
    public function stateToken(): string
    {
        $desired = $this->desired_visibility;
        $restrictions = $this->visibility_restrictions;
        ksort($desired);
        ksort($restrictions);

        return hash('sha256', json_encode([
            $this->user_id,
            $this->publication_version,
            $this->withdrawn_at?->toISOString(),
            $desired,
            $restrictions,
        ], JSON_THROW_ON_ERROR));
    }

    /**
     * @param  array<string, mixed>  $preferences
     * @param  array<string, mixed>  $systemMaximums
     */
    public function setVisibilityPreferences(array $preferences, array $systemMaximums): void
    {
        $desired = CvPublicationContentValidator::validateVisibility($systemMaximums, $preferences)['desired'];
        $restrictions = $this->visibility_restrictions;

        foreach ($desired as $field => $requested) {
            $published = $this->snapshot['authorized_visibility'][$field] ?? null;
            if ($published === null) {
                continue;
            }

            $current = CvAudience::from($restrictions[$field] ?? $published);
            $limit = $current->restrictTo(CvAudience::from($requested));
            if ($limit->value !== $published) {
                $restrictions[$field] = $limit->value;
            }
        }

        $this->desired_visibility = $desired;
        $this->visibility_restrictions = $restrictions;
    }

    /** Return a field ceiling only. Viewer and lifecycle authorization remain separate. */
    public function visibilityCeiling(string $field, ?CvAudience $systemMaximum): CvAudience
    {
        $published = $this->snapshot['authorized_visibility'][$field] ?? null;
        if ($published === null || $systemMaximum === null) {
            return CvAudience::OwnerOnly;
        }

        return CvAudience::from($this->visibility_restrictions[$field] ?? $published)
            ->restrictTo(CvAudience::from($published))
            ->restrictTo($systemMaximum);
    }

    /**
     * Internal storage transition. The caller must supply owner-scoped answers and
     * confirm explicit publication and eligibility before persisting this state.
     *
     * @param  array<string, mixed>  $answers
     * @param  array<string, mixed>  $systemMaximums
     */
    public function recordSnapshot(array $answers, array $systemMaximums, CarbonImmutable $publishedAt): void
    {
        $this->snapshot = CvPublicationContentValidator::validate(
            $this->user()->lockForUpdate()->firstOrFail(), $answers, $systemMaximums, $this->desired_visibility,
        );
        $this->publication_version++;
        $this->published_at = $publishedAt;
        $this->withdrawn_at = null;
        $this->visibility_restrictions = [];
    }

    public function recordWithdrawal(CarbonImmutable $withdrawnAt): void
    {
        if ($this->snapshot !== null && $this->withdrawn_at === null) {
            $this->withdrawn_at = $withdrawnAt;
        }
    }
}
