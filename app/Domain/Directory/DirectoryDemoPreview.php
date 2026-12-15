<?php

namespace App\Domain\Directory;

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Models\CvPublication;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use JsonException;
use RuntimeException;

/**
 * Private allowlist for the local directory fixture, never a production binding.
 * The encrypted manifest ties each account and publication to this database.
 */
final class DirectoryDemoPreview implements CvPublicationAuthority, DirectoryEligibility
{
    public function __construct(private readonly array $entries) {}

    public static function enabled(): bool
    {
        return app()->environment('local')
            && config('app.env') === 'local'
            && config('app.debug') === true
            && config('filesystems.disks.local.driver') === 'local'
            && config('taaruf_cv_visibility.maximum_visibility') === null
            && ! app()->bound(CvPublicationAuthority::class)
            && ! app()->bound(DirectoryEligibility::class);
    }

    public static function load(bool $strict = false): ?self
    {
        if (! self::enabled() || ! File::exists($path = self::path())) {
            return null;
        }

        try {
            $data = json_decode(Crypt::decryptString(File::get($path)), true, flags: JSON_THROW_ON_ERROR);
        } catch (DecryptException|JsonException $exception) {
            if ($strict) {
                throw new RuntimeException('The local directory demo manifest cannot be read. No accounts will be adopted.', previous: $exception);
            }

            return null;
        }

        return is_array($data) ? new self($data) : null;
    }

    public static function save(array $entries): void
    {
        throw_unless(self::enabled(), RuntimeException::class, 'Local directory preview is disabled.');
        $path = self::path();
        File::ensureDirectoryExists(dirname($path));
        File::replace($path, Crypt::encryptString(json_encode($entries, JSON_THROW_ON_ERROR)), 0600);
    }

    private static function path(): string
    {
        $connection = DB::connection();
        $database = hash('sha256', json_encode([
            $connection->getDriverName(), $connection->getConfig('host'),
            $connection->getConfig('port'), $connection->getDatabaseName(),
        ], JSON_THROW_ON_ERROR));

        return Storage::disk('local')->path("directory-demo/{$database}.enc");
    }

    public static function accountStamp(User $user): string
    {
        return hash('sha256', $user->id."\0".$user->email."\0".$user->getAuthPassword());
    }

    public static function publicationStamp(CvPublication $publication): string
    {
        return hash('sha256', json_encode($publication->snapshot, JSON_THROW_ON_ERROR));
    }

    /** @return array<string, value-of<CvAudience>> */
    public function maximums(): array
    {
        return array_replace(
            array_fill_keys(array_keys(CvPublicationContentValidator::fields()), CvAudience::OwnerOnly->value),
            array_fill_keys(['displayName', 'city', 'occupation', 'education', 'about', 'timeline', 'readiness'], CvAudience::Catalog->value),
        );
    }

    public function isAvailable(): bool
    {
        return self::enabled();
    }

    public function canView(User $viewer): bool
    {
        return $this->isAvailable() && ($this->entries[$viewer->id]['viewer'] ?? false) === true
            && $this->ownsAccount($viewer);
    }

    public function ownsAccount(User $user): bool
    {
        return $this->isAvailable() && ($this->entries[$user->id]['account'] ?? null) === self::accountStamp($user);
    }

    public function discoverableUsers(User $viewer): Builder
    {
        if (! $this->canView($viewer)) {
            return User::query()->whereKey([]);
        }

        $ids = User::query()->whereKey(array_keys($this->entries))
            ->get(['id', 'email', 'password'])
            ->filter(fn (User $user) => isset($this->entries[$user->id]['publication']) && $this->ownsAccount($user))
            ->modelKeys();

        return User::query()->whereKey($ids);
    }

    public function catalogIdentity(User $viewer, CvPublication $publication): ?string
    {
        $entry = $this->entries[$publication->user_id] ?? [];
        if (! $this->canView($viewer)
            || ($entry['publication'] ?? null) !== (int) $publication->getKey()
            || ($entry['snapshot'] ?? null) !== self::publicationStamp($publication)) {
            return null;
        }

        return $entry['alias'];
    }

    public function authorizePublication(User $owner): array
    {
        abort_unless($owner->isParticipant() && ! $owner->isSanctioned() && $this->ownsAccount($owner)
            && ($this->entries[$owner->id]['viewer'] ?? true) === false, 403);

        return $this->maximums();
    }

    public function authorizeWithdrawal(User $owner): void
    {
        // Preview authorization is used only to publish new seed fixtures.
        abort(403);
    }
}
