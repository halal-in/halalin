<?php

namespace App\Actions\Directory;

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Models\CvPublication;
use App\Rules\NoContactInfo;
use Illuminate\Support\Facades\Validator;
use TypeError;
use ValueError;

/**
 * @phpstan-import-type AudienceMap from CvPublicationContentValidator
 *
 * @phpstan-type CandidateCard array{id: int, displayName: string, city?: string, summary?: string, education?: string, occupation?: string, readiness?: string, timeline?: string}
 */
final class PresentCandidate
{
    /**
     * Project an already authorized publication into the catalog card payload.
     *
     * @param  AudienceMap  $maximums
     * @return CandidateCard|null
     */
    public function execute(CvPublication $publication, array $maximums, ?string $approvedIdentity, bool $detail = false): ?array
    {
        if (! $this->isCatalog($publication, $maximums, 'displayName') || ! $this->safeText($approvedIdentity)) {
            return null;
        }

        $card = ['id' => (int) $publication->getKey(), 'displayName' => trim($approvedIdentity)];
        foreach ([
            'city' => ['profile', 'city'],
            'summary' => ['answers', 'about'],
            'education' => ['answers', 'education'],
            'occupation' => ['answers', 'occupation'],
            'timeline' => ['answers', 'timeline'],
            ...($detail ? ['readiness' => ['answers', 'readiness']] : []),
        ] as $key => [$section, $field]) {
            if ($this->isCatalog($publication, $maximums, $field)) {
                $value = data_get($publication->snapshot, "{$section}.{$field}");
                if ($field === 'education' && $value === 'Lainnya') {
                    // Owner free text, shown only if it carries no contact details.
                    $other = data_get($publication->snapshot, 'answers.educationOther');
                    $value = $this->safeText($other) ? $other : $value;
                }
                if ($this->safeText($value)) {
                    $card[$key] = trim($value);
                }
            }
        }

        return $card;
    }

    /** @phpstan-assert-if-true string $value */
    private function safeText(mixed $value): bool
    {
        return is_string($value) && trim($value) !== ''
            && ! Validator::make(['value' => $value], ['value' => [new NoContactInfo]])->fails();
    }

    /** @param AudienceMap $maximums */
    private function isCatalog(CvPublication $publication, array $maximums, string $field): bool
    {
        try {
            $maximum = isset($maximums[$field]) ? CvAudience::from($maximums[$field]) : null;

            return $publication->visibilityCeiling($field, $maximum) === CvAudience::Catalog;
        } catch (ValueError|TypeError) {
            return false;
        }
    }
}
