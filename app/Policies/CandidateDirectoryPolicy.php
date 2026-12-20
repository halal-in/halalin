<?php

namespace App\Policies;

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Domain\Directory\DirectoryDemoPreview;
use App\Domain\Directory\DirectoryEligibility;
use App\Domain\Directory\ParticipantDirectoryEligibility;
use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Config;
use Illuminate\Validation\ValidationException;

/** @phpstan-import-type AudienceMap from CvPublicationContentValidator */
final class CandidateDirectoryPolicy
{
    public function __construct(private readonly ?DirectoryEligibility $eligibility = null) {}

    /** Access to the directory shell is not permission to see candidates. */
    public function viewAny(User $viewer): bool
    {
        return $viewer->hasVerifiedEmail()
            && $viewer->isParticipant()
            && ! $viewer->isSanctioned();
    }

    public function commitment(User $viewer): ?Interest
    {
        abort_unless($this->viewAny($viewer), 403);

        return Interest::query()->activeCommitmentsFor($viewer->id)
            ->latest('id')->first(['id', 'status', 'current_stage', 'receiver_approved_at']);
    }

    /**
     * Return the viewer's authorized publication scope, or null if directory
     * authorization cannot be established. Do not query candidates in that case.
     *
     * @return array{query: Builder<CvPublication>, maximums: AudienceMap, eligibility: DirectoryEligibility}|array{state: 'setup'}|null
     */
    public function discoverablePublications(User $viewer): ?array
    {
        abort_unless($this->viewAny($viewer), 403);

        $preview = $this->eligibility === null ? DirectoryDemoPreview::load() : null;
        $eligibility = $this->eligibility ?? $preview;
        if ($eligibility === null || ! $eligibility->isAvailable()) {
            return null;
        }

        // Test snapshots use their own authority and never enable the production provider.
        $maximums = match (true) {
            $eligibility instanceof ParticipantDirectoryEligibility => TestCvPublicationAuthority::maximums(),
            $preview !== null => $preview->maximums(),
            App::bound(CvPublicationAuthority::class) => $this->maximumVisibility(),
            default => null,
        };
        if ($maximums === null) {
            return null;
        }

        if (! $eligibility->canView($viewer)) {
            abort_unless($eligibility instanceof ParticipantDirectoryEligibility, 403);

            return ['state' => 'setup'];
        }

        $query = CvPublication::query()
            ->where('user_id', '!=', $viewer->getKey())
            ->whereNotNull('snapshot')
            ->whereNotNull('published_at')
            ->where('publication_version', '>', 0)
            ->whereNull('withdrawn_at')
            // Recheck in the read itself if a commitment starts after the shell check.
            ->whereNotExists(Interest::query()->activeCommitmentsFor($viewer->id)->selectRaw('1')->toBase())
            ->whereHas('user', fn (Builder $users) => $users
                ->whereNotNull('email_verified_at')
                ->where('is_blocked', false)
                ->where(fn (Builder $accounts) => $accounts
                    ->whereNull('suspended_until')->orWhere('suspended_until', '<=', now()))
                ->participants()
                ->whereNotExists(Interest::query()->activeCommitmentsFor('users.id')->selectRaw('1')->toBase()));

        $query
            ->whereNotExists(UserBlock::query()
                ->selectRaw('1')
                ->where(fn (Builder $pair) => $pair
                    ->where(fn (Builder $forward) => $forward
                        ->where('blocker_id', $viewer->getKey())
                        ->whereColumn('blocked_id', 'cv_publications.user_id'))
                    ->orWhere(fn (Builder $reverse) => $reverse
                        ->where('blocked_id', $viewer->getKey())
                        ->whereColumn('blocker_id', 'cv_publications.user_id')))
                ->toBase())
            ->whereIn('user_id', $eligibility->discoverableUsers($viewer)->select('users.id')->toBase());
        $this->constrainCatalogField($query, $maximums, 'displayName');

        return ['query' => $query, 'maximums' => $maximums, 'eligibility' => $eligibility];
    }

    /**
     * @param  Builder<CvPublication>  $query
     * @param  AudienceMap  $maximums
     */
    public function constrainCatalogField(Builder $query, array $maximums, string $field): void
    {
        if (($maximums[$field] ?? null) !== CvAudience::Catalog->value) {
            $query->whereRaw('1 = 0');

            return;
        }

        $query->where("snapshot->authorized_visibility->{$field}", CvAudience::Catalog->value)
            ->where(fn (Builder $publication) => $publication
                ->whereNull("visibility_restrictions->{$field}")
                ->orWhere("visibility_restrictions->{$field}", CvAudience::Catalog->value));
    }

    /** @return AudienceMap|null */
    private function maximumVisibility(): ?array
    {
        $maximums = Config::get('taaruf_cv_visibility.maximum_visibility');

        if (! is_array($maximums)) {
            return null;
        }

        try {
            return CvPublicationContentValidator::validateVisibility($maximums, [])['authorized'];
        } catch (ValidationException) {
            return null;
        }
    }
}
