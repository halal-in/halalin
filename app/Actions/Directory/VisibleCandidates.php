<?php

namespace App\Actions\Directory;

use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Directory\DirectoryDemoPreview;
use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\User;
use App\Policies\CandidateDirectoryPolicy;
use Illuminate\Database\Eloquent\Builder;

/**
 * @phpstan-import-type CandidateCard from PresentCandidate
 * @phpstan-import-type AudienceMap from CvPublicationContentValidator
 *
 * @phpstan-type Boundary array{publishedAt: string, id: int}
 * @phpstan-type Locked array{state: 'locked', process: array{id: int, status: 'pending'|'awaiting-approval'|'paused'|'active', stage: int}}
 */
final class VisibleCandidates
{
    private const PAGE_SIZE = 24;

    private const COLUMNS = ['id', 'user_id', 'published_at', 'publication_version', 'snapshot', 'visibility_restrictions'];

    public function __construct(
        private readonly CandidateDirectoryPolicy $policy,
        private readonly PresentCandidate $presenter,
    ) {}

    /**
     * @param  Boundary|null  $after
     * @return Locked|array{state: 'unavailable'|'setup'}|array{state: 'available', candidates: list<CandidateCard>, next: Boundary|null}
     */
    public function execute(User $viewer, string $keyword = '', string $education = '', ?array $after = null): array
    {
        if ($locked = $this->locked($viewer)) {
            return $locked;
        }

        $scope = $this->policy->discoverablePublications($viewer);

        if (! isset($scope['query'])) {
            return $scope ?? ['state' => 'unavailable'];
        }

        // A small fixture still exercises the same pagination path.
        $pageSize = $scope['eligibility'] instanceof DirectoryDemoPreview ? 6 : self::PAGE_SIZE;
        $query = $scope['query']
            ->latest('published_at')
            ->latest('id')
            ->limit($pageSize + 1);
        $this->filter($query, $scope['maximums'], $keyword, $education);

        $candidates = [];
        $lastVisible = null;

        // Neither a skipped identity nor a suppressed field can emit a page
        // boundary. Read bounded batches until an extra public match is found.
        do {
            $batch = clone $query;
            if ($after !== null) {
                $batch->where(fn (Builder $window) => $window->where('published_at', '<', $after['publishedAt'])
                    ->orWhere(fn (Builder $tie) => $tie->where('published_at', $after['publishedAt'])
                        ->where('id', '<', $after['id'])));
            }

            $publications = $batch->get(self::COLUMNS);
            foreach ($publications as $publication) {
                $after = ['publishedAt' => (string) $publication->getRawOriginal('published_at'), 'id' => (int) $publication->getKey()];
                $card = $this->presenter->execute($publication, $scope['maximums'], $scope['eligibility']->catalogIdentity($viewer, $publication));

                if ($card === null || ! $this->matches($card, $keyword, $education)) {
                    continue;
                }
                if (count($candidates) === $pageSize) {
                    return ['state' => 'available', 'candidates' => $candidates, 'next' => $lastVisible];
                }
                $candidates[] = $card;
                $lastVisible = $after;
            }
        } while ($publications->count() === $pageSize + 1);

        return ['state' => 'available', 'candidates' => $candidates, 'next' => null];
    }

    /** @return Locked|array{state: 'visible', candidate: CandidateCard, ownerId: int, version: int}|null */
    public function show(User $viewer, string $publicationId): ?array
    {
        if ($locked = $this->locked($viewer)) {
            return $locked;
        }

        $scope = $this->policy->discoverablePublications($viewer);
        if (! isset($scope['query'])) {
            return null;
        }

        $publication = $scope['query']->whereKey($publicationId)->first(self::COLUMNS);
        if ($publication === null) {
            return null;
        }

        // The owner is resolved from the authorized publication, not the URL.
        // Only the projected card is sent to the browser.
        $candidate = $this->presenter->execute($publication, $scope['maximums'], $scope['eligibility']->catalogIdentity($viewer, $publication), detail: true);

        return $candidate === null ? null : ['state' => 'visible', 'candidate' => $candidate, 'ownerId' => $publication->user_id, 'version' => $publication->publication_version];
    }

    /** @return Locked|null */
    private function locked(User $viewer): ?array
    {
        $interest = $this->policy->commitment($viewer);
        if ($interest === null) {
            return null;
        }

        return [
            'state' => 'locked',
            'process' => [
                'id' => (int) $interest->getKey(),
                'status' => match (true) {
                    $interest->isAwaitingResponse() => 'pending',
                    $interest->current_stage === 1 && $interest->receiver_approved_at !== null => 'awaiting-approval',
                    $interest->status === Interest::STATUS_JEDA => 'paused',
                    default => 'active',
                },
                'stage' => $interest->current_stage,
            ],
        ];
    }

    /**
     * @param  Builder<CvPublication>  $query
     * @param  AudienceMap  $maximums
     */
    private function filter(Builder $query, array $maximums, string $keyword, string $education): void
    {
        if ($education !== '') {
            $this->policy->constrainCatalogField($query, $maximums, 'education');
            $query->where('snapshot->answers->education', $education);
        }

        if ($keyword !== '') {
            $pattern = '%'.strtr(mb_strtolower($keyword), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $query->where(function (Builder $fields) use ($maximums, $pattern, $keyword) {
                foreach (['city' => 'profile', 'occupation' => 'answers'] as $field => $section) {
                    $fields->orWhere(function (Builder $match) use ($maximums, $pattern, $keyword, $section, $field) {
                        $this->policy->constrainCatalogField($match, $maximums, $field);
                        // SQLite LOWER is ASCII-only; match the projected text
                        // below when a keyword cannot use that prefilter.
                        if ($match->getModel()->getConnection()->getDriverName() !== 'sqlite' || mb_check_encoding($keyword, 'ASCII')) {
                            $column = $match->getQuery()->getGrammar()->wrap("snapshot->{$section}->{$field}");
                            $match->whereRaw("lower({$column}) like ? escape '!'", [$pattern]);
                        }
                    });
                }
            });
        }
    }

    /** @param CandidateCard $card */
    private function matches(array $card, string $keyword, string $education): bool
    {
        return ($education === '' || ($card['education'] ?? null) === $education)
            && ($keyword === ''
                || mb_stripos($card['city'] ?? '', $keyword) !== false
                || mb_stripos($card['occupation'] ?? '', $keyword) !== false);
    }
}
