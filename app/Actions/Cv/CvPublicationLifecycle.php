<?php

namespace App\Actions\Cv;

use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\CvPublicationConflict;
use App\Models\CvPublication;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class CvPublicationLifecycle
{
    public function __construct(private readonly CvPublicationAuthority $authority) {}

    public function publish(User $actor, int $expectedDraftVersion, ?string $expectedPublicationState): CvPublication
    {
        return DB::transaction(function () use ($actor, $expectedDraftVersion, $expectedPublicationState): CvPublication {
            $owner = self::lockOwner($actor);
            $maximums = $this->authority->authorizePublication($owner);
            $draft = $owner->cvDraft()->lockForUpdate()->first();

            if ($draft === null || $draft->lock_version !== $expectedDraftVersion) {
                throw new CvPublicationConflict('The draft is missing or has changed. Reload it before publishing.');
            }

            $publication = self::lockPublication($owner, $expectedPublicationState);
            if ($publication === null) {
                $publication = new CvPublication;
                $publication->user()->associate($owner);
            }

            $publication->recordSnapshot($draft->answers, $maximums, CarbonImmutable::now('UTC'));
            $this->save($publication);

            return $publication;
        });
    }

    public function withdraw(User $actor, string $expectedPublicationState): CvPublication
    {
        return DB::transaction(function () use ($actor, $expectedPublicationState): CvPublication {
            $owner = self::lockOwner($actor);
            $this->authority->authorizeWithdrawal($owner);
            $publication = self::lockPublication($owner, $expectedPublicationState);

            if ($publication === null || $publication->snapshot === null) {
                throw new CvPublicationConflict('There is no published snapshot to withdraw.');
            }

            $publication->recordWithdrawal(CarbonImmutable::now('UTC'));
            $this->save($publication);

            return $publication;
        });
    }

    /** Lock before reading draft or publication state in a CV write transaction. */
    public static function lockOwner(User $actor): User
    {
        return User::query()->lockForUpdate()->findOrFail($actor->id);
    }

    /** Read and verify the publication state while holding the owner lock. */
    public static function lockPublication(User $owner, ?string $expectedState): ?CvPublication
    {
        $publication = CvPublication::query()->whereBelongsTo($owner, 'user')->lockForUpdate()->first();

        if ($publication?->stateToken() !== $expectedState) {
            throw new CvPublicationConflict('The publication or its privacy state has changed. Reload it before continuing.');
        }

        return $publication;
    }

    private function save(CvPublication $publication): void
    {
        if ($publication->isDirty() && ! $publication->save()) {
            throw new RuntimeException('The CV publication state could not be saved.');
        }
    }
}
