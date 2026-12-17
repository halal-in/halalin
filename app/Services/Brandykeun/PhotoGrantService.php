<?php

namespace App\Services\Brandykeun;

use App\Models\Interest;
use App\Models\PhotoAccessGrant;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserPhoto;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Validation\ValidationException;

/**
 * Manages full-photo privacy access grants with mandatory verified pendamping confirmation.
 */
class PhotoGrantService
{
    public function __construct(
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    public function isBlockedBetween(int $userA, int $userB): bool
    {
        return UserBlock::query()
            ->where(function ($query) use ($userA, $userB) {
                $query->where('blocker_id', $userA)->where('blocked_id', $userB);
            })
            ->orWhere(function ($query) use ($userA, $userB) {
                $query->where('blocker_id', $userB)->where('blocked_id', $userA);
            })
            ->exists();
    }

    /**
     * Find the latest active ta'aruf interest for the user that is not terminated or blocked.
     */
    public function activeTaarufFor(User $user): ?Interest
    {
        $candidates = Interest::query()
            ->with(['sender', 'receiver'])
            ->where(function ($query) use ($user) {
                $query->where('sender_id', $user->id)
                    ->orWhere('receiver_id', $user->id);
            })
            ->where('status', '!=', Interest::STATUS_BERHENTI)
            ->where(function ($query) {
                $query->where('status', Interest::STATUS_LANJUT)
                    ->orWhereNotNull('receiver_approved_at');
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        foreach ($candidates as $interest) {
            $partnerId = (int) $interest->sender_id === (int) $user->id
                ? (int) $interest->receiver_id
                : (int) $interest->sender_id;

            if (! $this->isBlockedBetween((int) $user->id, $partnerId)) {
                return $interest;
            }
        }

        return null;
    }

    public function hasVerifiedPendamping(User $owner): bool
    {
        $guardianIds = $this->pendampingResolver->guardianUserIdsFor((int) $owner->id);

        if ($guardianIds === []) {
            return false;
        }

        return User::query()
            ->whereIn('id', $guardianIds)
            ->where('is_verified', true)
            ->exists();
    }

    /**
     * Request a photo access grant for an active ta'aruf partner (starts as pending_pendamping).
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function requestGrant(User $owner, UserPhoto $photo, Interest $interest): PhotoAccessGrant
    {
        if ((int) $photo->user_id !== (int) $owner->id) {
            throw new AuthorizationException('Anda tidak berhak membagikan foto milik pengguna lain.');
        }

        if ($photo->replaced_at !== null) {
            throw ValidationException::withMessages([
                'photo_id' => 'Foto sudah diganti atau dihapus dan tidak dapat dibagikan.',
            ]);
        }

        $isParticipant = (int) $interest->sender_id === (int) $owner->id
            || (int) $interest->receiver_id === (int) $owner->id;

        if (! $isParticipant) {
            throw new AuthorizationException('Sesi ta\'aruf tidak terkait dengan akun Anda.');
        }

        $isActiveTaaruf = $interest->status !== Interest::STATUS_BERHENTI
            && ($interest->status === Interest::STATUS_LANJUT || $interest->receiver_approved_at !== null);

        if (! $isActiveTaaruf) {
            throw ValidationException::withMessages([
                'interest_id' => 'Izin akses foto hanya dapat diberikan kepada pasangan ta\'aruf yang aktif.',
            ]);
        }

        $recipientId = (int) $interest->sender_id === (int) $owner->id
            ? (int) $interest->receiver_id
            : (int) $interest->sender_id;

        if ($this->isBlockedBetween((int) $owner->id, $recipientId)) {
            throw ValidationException::withMessages([
                'interest_id' => 'Tidak dapat memberikan izin karena terdapat pemblokiran antar pengguna.',
            ]);
        }

        if (! $this->hasVerifiedPendamping($owner)) {
            throw ValidationException::withMessages([
                'pendamping' => 'Pendamping terverifikasi wajib ada sebelum memberikan izin akses foto.',
            ]);
        }

        $existing = PhotoAccessGrant::query()
            ->where('photo_id', $photo->id)
            ->where('owner_id', $owner->id)
            ->where('recipient_id', $recipientId)
            ->whereIn('status', ['pending_pendamping', 'active'])
            ->latest('id')
            ->first();

        if ($existing) {
            return $existing;
        }

        return PhotoAccessGrant::create([
            'photo_id' => $photo->id,
            'owner_id' => $owner->id,
            'recipient_id' => $recipientId,
            'interest_id' => $interest->id,
            'status' => 'pending_pendamping',
        ]);
    }

    /**
     * Confirm a pending photo access grant as the owner's verified active pendamping.
     * Never exposes photo metadata, URL, or bytes.
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function confirmAsPendamping(User $pendamping, PhotoAccessGrant $grant): PhotoAccessGrant
    {
        if (! $this->pendampingResolver->isActivePendampingOf((int) $pendamping->id, (int) $grant->owner_id)) {
            throw new AuthorizationException('Anda bukan pendamping aktif untuk pemilik foto ini.');
        }

        if (! $pendamping->is_verified) {
            throw new AuthorizationException('Akun pendamping harus terverifikasi untuk mengonfirmasi izin akses foto.');
        }

        $grant->loadMissing(['photo', 'interest']);

        if ($grant->status !== 'pending_pendamping' || $grant->photo === null || $grant->photo->replaced_at !== null) {
            throw ValidationException::withMessages([
                'grant' => 'Izin akses foto sudah diproses atau foto telah diganti.',
            ]);
        }

        if ($grant->interest === null || $grant->interest->status === Interest::STATUS_BERHENTI) {
            throw ValidationException::withMessages([
                'grant' => 'Sesi ta\'aruf sudah berakhir.',
            ]);
        }

        if ($this->isBlockedBetween((int) $grant->owner_id, (int) $grant->recipient_id)) {
            throw ValidationException::withMessages([
                'grant' => 'Tidak dapat mengonfirmasi izin karena terdapat pemblokiran antar pengguna.',
            ]);
        }

        $grant->update([
            'status' => 'active',
            'confirmed_by_pendamping_id' => $pendamping->id,
            'confirmed_at' => now(),
        ]);

        return $grant->fresh();
    }

    public function revoke(PhotoAccessGrant $grant, string $reason = 'manual'): void
    {
        if ($grant->status === 'revoked') {
            return;
        }

        $grant->update([
            'status' => 'revoked',
            'revoked_at' => now(),
            'revoked_reason' => mb_substr($reason, 0, 32),
        ]);
    }

    public function revokeForPhoto(UserPhoto $photo, string $reason = 'photo_replaced'): void
    {
        PhotoAccessGrant::query()
            ->where('photo_id', $photo->id)
            ->whereIn('status', ['pending_pendamping', 'active'])
            ->update([
                'status' => 'revoked',
                'revoked_at' => now(),
                'revoked_reason' => mb_substr($reason, 0, 32),
            ]);
    }

    public function revokeAllBetween(int $userA, int $userB, string $reason = 'blocked'): void
    {
        PhotoAccessGrant::query()
            ->whereIn('status', ['pending_pendamping', 'active'])
            ->where(function ($query) use ($userA, $userB) {
                $query->where(function ($q) use ($userA, $userB) {
                    $q->where('owner_id', $userA)->where('recipient_id', $userB);
                })->orWhere(function ($q) use ($userA, $userB) {
                    $q->where('owner_id', $userB)->where('recipient_id', $userA);
                });
            })
            ->update([
                'status' => 'revoked',
                'revoked_at' => now(),
                'revoked_reason' => mb_substr($reason, 0, 32),
            ]);
    }

    public function canViewPhoto(User $viewer, UserPhoto $photo): bool
    {
        if ($photo->replaced_at !== null) {
            return false;
        }

        if ((int) $viewer->id === (int) $photo->user_id) {
            return true;
        }

        if ($this->isBlockedBetween((int) $photo->user_id, (int) $viewer->id)) {
            return false;
        }

        return PhotoAccessGrant::query()
            ->where('photo_id', $photo->id)
            ->where('recipient_id', $viewer->id)
            ->where('status', 'active')
            ->whereHas('interest', function ($query) {
                $query->where('status', '!=', Interest::STATUS_BERHENTI);
            })
            ->exists();
    }
}
