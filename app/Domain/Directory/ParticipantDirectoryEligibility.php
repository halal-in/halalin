<?php

namespace App\Domain\Directory;

use App\Models\CvPublication;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

final class ParticipantDirectoryEligibility implements DirectoryEligibility
{
    public function isAvailable(): bool
    {
        return true;
    }

    public function canView(User $viewer): bool
    {
        return $viewer->hasVerifiedEmail()
            && $viewer->isParticipant()
            && ! $viewer->isSanctioned();
    }

    public function discoverableUsers(User $viewer): Builder
    {
        return User::query()
            ->participants()
            ->whereNotNull('email_verified_at')
            ->where('is_blocked', false)
            ->where(fn (Builder $q) => $q->whereNull('suspended_until')->orWhere('suspended_until', '<=', now()))
            ->whereKeyNot($viewer->getKey());
    }

    public function catalogIdentity(User $viewer, CvPublication $publication): ?string
    {
        // Gunakan data dari snapshot publikasi (bukan nama akun langsung)
        return $publication->snapshot['full_name'] ?? 'Peserta #' . $publication->user_id;
    }
}