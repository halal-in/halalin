<?php

namespace App\Actions\Cv;

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Domain\Directory\DirectoryEligibility;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Models\CvPublication;
use App\Models\KycVerification;
use App\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/** @phpstan-import-type AudienceMap from CvPublicationContentValidator */
final class CvVisibilityPreferences
{
    public function __construct(private readonly DirectoryEligibility $directory) {}

    public function canRestrictExisting(User $owner): bool
    {
        return $this->isConfirmedParticipant($owner)
            && ! EnsurePrivateCvAuthor::allows($owner)
            && CvPublication::query()->whereBelongsTo($owner, 'user')->whereNotNull('snapshot')->exists();
    }

    /** @return array<string, mixed> */
    public function read(User $owner): array
    {
        $this->requireParticipant($owner);
        $publication = CvPublication::query()->whereBelongsTo($owner, 'user')->first();
        $restrictionOnly = $this->restrictionOnly($owner, $publication);

        return $this->view($owner, $publication, $this->maximums(), $restrictionOnly);
    }

    /**
     * @param  array<string, mixed>  $preferences
     * @return array<string, mixed>
     */
    public function update(User $actor, array $preferences, ?string $expectedState): array
    {
        return DB::transaction(function () use ($actor, $preferences, $expectedState): array {
            $owner = CvPublicationLifecycle::lockOwner($actor);
            $this->requireParticipant($owner);
            $publication = CvPublicationLifecycle::lockPublication($owner, $expectedState);
            $restrictionOnly = $this->restrictionOnly($owner, $publication);
            $maximums = $this->maximums();

            if ($publication === null) {
                $publication = new CvPublication;
                $publication->user()->associate($owner);
            }

            $previous = $publication->desired_visibility;
            $publication->setVisibilityPreferences($preferences, $maximums);

            if ($restrictionOnly) {
                $previous = CvPublicationContentValidator::normalizeStoredPreferences($previous, $maximums);
                foreach ($maximums as $field => $limit) {
                    $current = CvAudience::from($previous[$field] ?? $limit);
                    $requested = CvAudience::from($publication->desired_visibility[$field] ?? $limit);
                    abort_if($requested->restrictTo($current) !== $requested, 403, 'This account can only make its existing CV more private.');
                }
            }

            if ($publication->isDirty() && ! $publication->save()) {
                throw new RuntimeException('The CV visibility preferences could not be saved.');
            }

            return $this->view($owner, $publication, $maximums, $restrictionOnly);
        });
    }

    private function requireParticipant(User $owner): void
    {
        abort_unless($this->isConfirmedParticipant($owner), 403);
    }

    private function isConfirmedParticipant(User $owner): bool
    {
        return $owner->hasVerifiedEmail() && $owner->accountRole() === 'candidate';
    }

    private function restrictionOnly(User $owner, ?CvPublication $publication): bool
    {
        $restrictionOnly = ! EnsurePrivateCvAuthor::allows($owner);
        abort_if($restrictionOnly && $publication?->snapshot === null, 403);

        return $restrictionOnly;
    }

    /** @return AudienceMap */
    private function maximums(): array
    {
        $maximums = TestCvPublicationAuthority::enabled()
            ? TestCvPublicationAuthority::maximums()
            : Config::get('taaruf_cv_visibility.maximum_visibility');
        abort_unless(is_array($maximums), 503, 'The CV visibility limits are unavailable.');

        try {
            return CvPublicationContentValidator::validateVisibility($maximums, [])['authorized'];
        } catch (ValidationException) {
            abort(503, 'The CV visibility limits are unavailable.');
        }
    }

    /**
     * @param  AudienceMap  $maximums
     * @return array<string, mixed>
     */
    private function view(User $owner, ?CvPublication $publication, array $maximums, bool $restrictionOnly): array
    {
        $preferences = CvPublicationContentValidator::normalizeStoredPreferences($publication->desired_visibility ?? [], $maximums);
        $fields = [];

        foreach (CvPublicationContentValidator::fields() as $id => $field) {
            $maximum = CvAudience::from($maximums[$id]);
            $desired = CvAudience::from($preferences[$id] ?? $maximum->value);
            $effective = $publication?->snapshot === null ? null : $publication->visibilityCeiling($id, $maximum);
            $editingLimit = $restrictionOnly ? $desired : $maximum;
            $options = array_filter(CvAudience::cases(), static fn (CvAudience $choice): bool => $choice->restrictTo($editingLimit) === $choice);

            $fields[$id] = [
                'label' => $field['label'],
                'required' => $field['required'],
                'hideable' => CvPublicationContentValidator::isHideable($field),
                'maximum_visibility' => $maximum->value,
                'options' => ! CvPublicationContentValidator::isHideable($field) ? [$maximum->value] : array_values(array_map(static fn (CvAudience $choice): string => $choice->value, $options)),
                'desired_visibility' => $desired->value,
                'authorized_visibility' => $publication->snapshot['authorized_visibility'][$id] ?? null,
                'effective_visibility' => $effective?->value,
                'expansion_requires_republication' => $effective !== null && $desired->restrictTo($effective) !== $desired,
            ];
        }

        $status = match (true) {
            $publication?->snapshot === null => 'unpublished',
            $publication->withdrawn_at !== null => 'withdrawn',
            default => 'published',
        };
        $review = KycVerification::query()->whereBelongsTo($owner, 'user')->latest('id')->first();

        return [
            'test_publication' => TestCvPublicationAuthority::enabled(),
            'state_token' => $publication?->stateToken(),
            'publication_version' => $publication->publication_version ?? 0,
            'status' => $status,
            // Publication and visibility are separate: published CVs stay hidden until identity is approved.
            'listed' => $status === 'published' && $this->directory->canView($owner),
            'identity' => match (true) {
                $review === null => 'missing',
                $review->isFinallyApproved() => 'approved',
                $review->status === 'pending' => 'pending',
                default => 'action_needed',
            },
            'published_at' => $publication?->published_at?->toISOString(),
            'restriction_only' => $restrictionOnly,
            'preferences' => (object) $preferences,
            'fields' => $fields,
        ];
    }
}
