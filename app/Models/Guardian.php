<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;

class Guardian extends Model
{
    protected $fillable = ['user_id', 'ward_user_id'];

    /**
     * Ambil seluruh ID calon dampingan milik seorang wali/pendamping dari
     * tabel `guardians` maupun `pendamping_associations`.
     *
     * @return Collection<int, int>
     */
    public static function wardIdsFor(int $userId): Collection
    {
        $legacyWardIds = self::query()
            ->where('user_id', $userId)
            ->pluck('ward_user_id');

        $pendampingWardIds = PendampingAssociation::query()
            ->where('pendamping_id', $userId)
            ->pluck('participant_id');

        return $legacyWardIds
            ->merge($pendampingWardIds)
            ->map(fn (mixed $id): int => (int) $id)
            ->unique()
            ->values();
    }

    /**
     * Periksa apakah user merupakan wali/pendamping dari salah satu kandidat.
     *
     * @param  array<int, int>  $wardIds
     */
    public static function isGuardianOfAny(int $userId, array $wardIds): bool
    {
        if ($wardIds === []) {
            return false;
        }

        return self::query()
            ->where('user_id', $userId)
            ->whereIn('ward_user_id', $wardIds)
            ->exists()
            || PendampingAssociation::query()
                ->where('pendamping_id', $userId)
                ->whereIn('participant_id', $wardIds)
                ->exists();
    }

    /**
     * Ambil nama-nama wali/pendamping yang terhubung dengan kandidat tertentu.
     *
     * @param  array<int, int>  $wardIds
     * @return Collection<int, string>
     */
    public static function guardianNamesForWards(array $wardIds): Collection
    {
        if ($wardIds === []) {
            return collect();
        }

        $legacyNames = self::query()
            ->with('user:id,name')
            ->whereIn('ward_user_id', $wardIds)
            ->get()
            ->pluck('user.name');

        $pendampingNames = PendampingAssociation::query()
            ->with('pendamping:id,name')
            ->whereIn('participant_id', $wardIds)
            ->get()
            ->pluck('pendamping.name');

        return $legacyNames
            ->merge($pendampingNames)
            ->filter(fn (mixed $name): bool => is_string($name) && $name !== '')
            ->unique()
            ->values();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function ward(): BelongsTo
    {
        return $this->belongsTo(User::class, 'ward_user_id');
    }
}
