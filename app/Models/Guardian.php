<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Collection;

class Guardian extends Model
{
    protected $fillable = ['user_id', 'ward_user_id'];

    /**
     * Only explicit Guardian links grant legacy case access. Accepting an
     * invitation reserves capacity but does not grant access to any case.
     *
     * @return Collection<int, int>
     */
    public static function wardIdsFor(int $userId): Collection
    {
        return self::query()
            ->where('user_id', $userId)
            ->distinct()
            ->pluck('ward_user_id')
            ->map(fn (mixed $id): int => (int) $id);
    }

    /** @param  array<int, int>  $wardIds */
    public static function isGuardianOfAny(int $userId, array $wardIds): bool
    {
        return self::query()
            ->where('user_id', $userId)
            ->whereIn('ward_user_id', $wardIds)
            ->exists();
    }

    /**
     * @param  array<int, int>  $wardIds
     * @return Collection<int, string>
     */
    public static function guardianNamesForWards(array $wardIds): Collection
    {
        return self::query()
            ->with('user:id,name')
            ->whereIn('ward_user_id', $wardIds)
            ->get()
            ->pluck('user.name')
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
