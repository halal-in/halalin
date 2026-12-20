<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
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
 * @property CarbonImmutable|null $date_of_birth
 * @property string|null $gender
 */
#[Fillable([
    'role_id',
    'name',
    'email',
    'password',
    'phone_number',
    'is_verified',
    'age',
    'date_of_birth',
    'location',
    'is_blocked',
    'gender',
    'suspended_until',
    'warning_count',
    'occupation',
])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token', 'date_of_birth'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    public const MINIMUM_AGES_BY_ROLE = ['candidate' => 19, 'guardian' => 18];

    /** Keep existing accounts usable within Marinasi without changing shared authorization. */
    public function accountRole(): ?string
    {
        $name = $this->role?->name;

        return match ($name) {
            'user' => 'candidate',
            'wali' => 'guardian',
            default => $name,
        };
    }

    /** @return list<string> */
    public function requiredOnboardingProfileFields(): array
    {
        return isset(self::MINIMUM_AGES_BY_ROLE[$this->accountRole() ?? ''])
            ? ['name', 'email', 'date_of_birth', 'phone_number', 'location']
            : [];
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'date_of_birth' => 'immutable_date',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'is_verified' => 'boolean',
            'is_blocked' => 'boolean',
            'suspended_until' => 'datetime',
            'warning_count' => 'integer',
        ];
    }

    /** @return Attribute<string|null, never> */
    protected function age(): Attribute
    {
        return Attribute::get(fn (?string $legacyAge): ?string => $this->date_of_birth === null
            ? $legacyAge
            : (string) self::ageOn($this->date_of_birth, self::ageCalendarDate()));
    }

    public static function ageCalendarDate(): CarbonImmutable
    {
        return CarbonImmutable::today('Asia/Jakarta');
    }

    public static function ageOn(CarbonImmutable $birthDate, CarbonImmutable $date): int
    {
        // A February 29 birthday reaches its anniversary on March 1 in non-leap years.
        return $date->year - $birthDate->year - (int) ($date->format('md') < $birthDate->format('md'));
    }

    public function markEmailAsVerified(): bool
    {
        return $this->getConnection()->transaction(function (): bool {
            $current = $this->newModelQuery()->whereKey($this->getKey())->lockForUpdate()->first();

            if ($current === null || $current->email !== $this->email || $current->hasVerifiedEmail()) {
                return false;
            }

            $verifiedAt = $this->freshTimestamp();
            if (! $current->forceFill(['email_verified_at' => $verifiedAt])->save()) {
                return false;
            }

            $this->forceFill(['email_verified_at' => $verifiedAt])->syncOriginalAttribute('email_verified_at');

            return true;
        });
    }

    /** @return HasMany<PolicyConsent, $this> */
    public function policyConsents(): HasMany
    {
        return $this->hasMany(PolicyConsent::class);
    }

    /** @return HasOne<CvDraft, $this> */
    public function cvDraft(): HasOne
    {
        return $this->hasOne(CvDraft::class);
    }

    /** @return HasOne<PendampingInvitation, $this> */
    public function pendampingInvitation(): HasOne
    {
        return $this->hasOne(PendampingInvitation::class, 'participant_id');
    }

    /** @return HasOne<PendampingAssociation, $this> */
    public function pendampingAssociation(): HasOne
    {
        return $this->hasOne(PendampingAssociation::class, 'participant_id');
    }

    /** @return HasMany<PendampingAssociation, $this> */
    public function pendampingAssignments(): HasMany
    {
        return $this->hasMany(PendampingAssociation::class, 'pendamping_id');
    }

    /** @return BelongsTo<Role, $this> */
    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function userPhotos()
    {
        return $this->hasMany(UserPhoto::class, 'user_id');
    }

    public function guardians()
    {
        return $this->hasOne(Guardian::class, 'user_id');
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

    /** @return HasMany<GuardianInvitation, $this> */
    public function sentGuardianInvitations(): HasMany
    {
        return $this->hasMany(GuardianInvitation::class, 'candidate_id');
    }

    /** @return HasMany<GuardianInvitation, $this> */
    public function receivedGuardianInvitations(): HasMany
    {
        return $this->hasMany(GuardianInvitation::class, 'guardian_id');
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

    public function testIdentityStatus(): ?string
    {
        if (! config('team_testing.synthetic_identity') || ! $this->hasVerifiedEmail()
            || $this->is_verified || $this->isSanctioned()
            || ! isset(self::MINIMUM_AGES_BY_ROLE[$this->role?->name ?? ''])
            || $this->kycVerifications()->whereNull('test_gender')->exists()) {
            return null;
        }

        return $this->kycVerifications()->whereNotNull('test_gender')->latest('id')->value('status') ?? 'new';
    }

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
        return $this->role?->name === 'moderator' && $this->role->is_moderator;
    }

    public function hasAdminPermission(string $permission): bool
    {
        return $this->isModerator() && array_key_exists($permission, config('admin.permissions'));
    }

    /** @return list<string> */
    public function adminPermissions(): array
    {
        return $this->isModerator() ? array_keys(config('admin.permissions')) : [];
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
