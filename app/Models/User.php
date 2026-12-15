<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'role_id',
    'name',
    'email',
    'password',
    'phone_number',
    'is_verified',
    'age',
    'location',
    'is_blocked',
    'gender',
    'suspended_until',
    'warning_count',
    'occupation',
])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'is_verified' => 'boolean',
            'is_blocked' => 'boolean',
            'suspended_until' => 'datetime',
            'warning_count' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Role, $this>
     */
    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function userPhotos()
    {
        return $this->hasMany(UserPhoto::class, 'user_id');
    }

    public function wards(): HasMany
    {
        return $this->hasMany(Guardian::class, 'user_id');
    }

    /**
     * @return HasOne<Guardian, $this>
     */
    public function guardian(): HasOne
    {
        return $this->hasOne(Guardian::class, 'ward_user_id');
    }

    public function reportsSent(): HasMany
    {
        return $this->hasMany(UserReport::class, 'reporter_id');
    }

    public function reportsReceived(): HasMany
    {
        return $this->hasMany(UserReport::class, 'reported_id');
    }

    public function interestSender()
    {
        return $this->hasMany(Interest::class, 'sender_id');
    }

    public function interestReceiver()
    {
        return $this->hasMany(Interest::class, 'receiver_id');
    }

    /* ------------------------------------------------------------------
     | Panel Moderator (see docs/database/2026-12-06-migration-panel-moderator.md)
     * ------------------------------------------------------------------ */

    public function kycVerifications(): HasMany
    {
        return $this->hasMany(KycVerification::class, 'user_id');
    }

    /** Panel Moderator speaks ikhwan/akhwat; the users table stores male/female. */
    public const PANEL_GENDER = ['ikhwan' => 'male', 'akhwat' => 'female'];

    /** Ta'aruf participants (role `candidate`): the population the moderator panel manages. */
    public function scopeParticipants(Builder $query): Builder
    {
        return $query->whereHas('role', fn (Builder $q) => $q->where('name', 'candidate'));
    }

    public function isParticipant(): bool
    {
        return $this->role?->name === 'candidate';
    }

    /** This user's gender as the panel shows it (ikhwan/akhwat), or null if unknown. */
    public function panelGender(): ?string
    {
        return array_search($this->gender, self::PANEL_GENDER, true) ?: null;
    }

    public function isModerator(): bool
    {
        return (bool) $this->role?->is_moderator;
    }

    public function hasAdminPermission(string $permission): bool
    {
        if (! $this->isModerator()) {
            return false;
        }

        if ($this->role->name === 'super_admin') {
            return true;
        }

        return $this->role->permissions->contains('permission', $permission);
    }

    /** @return list<string> */
    public function adminPermissions(): array
    {
        if (! $this->isModerator()) {
            return [];
        }

        if ($this->role->name === 'super_admin') {
            return array_keys(config('admin.permissions'));
        }

        return $this->role->permissions->pluck('permission')->values()->all();
    }

    /** Banned, or suspended until a moment that has not passed yet. */
    public function isSanctioned(): bool
    {
        return $this->is_blocked
            || ($this->suspended_until !== null && $this->suspended_until->isFuture());
    }

    /** active | review | warning | suspended | banned */
    public function accountStatus(): string
    {
        return match (true) {
            $this->is_blocked => 'banned',
            $this->suspended_until !== null && $this->suspended_until->isFuture() => 'suspended',
            ! $this->is_verified => 'review',
            $this->warning_count > 0 => 'warning',
            default => 'active',
        };
    }
}
