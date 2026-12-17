<?php

namespace App\Actions\Taaruf;

use App\Models\Interest;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Satu-satunya tempat membentuk data kartu pengajuan. Email, nomor telepon,
 * dan nama lengkap calon lawan tidak boleh keluar dari sini.
 *
 * @phpstan-type Counterpart array{
 *     displayName: string,
 *     age: int|null,
 *     occupation: string|null,
 *     location: string|null,
 *     guardianName: string|null,
 * }
 * @phpstan-type InterestCard array{
 *     id: int,
 *     viewerRole: 'sender'|'receiver',
 *     counterpart: Counterpart,
 *     message: string|null,
 *     status: string,
 *     currentStage: int,
 *     receiverApproved: bool,
 *     endType: string|null,
 *     endReason: string|null,
 *     daysLeft: int|null,
 *     isLocked: bool,
 *     createdAt: string|null,
 * }
 */
class PresentInterestCard
{
    /** Sapaan dan gelar depan yang bukan bagian dari nama. */
    private const HONORIFICS = [
        'akh', 'akhi', 'ukh', 'ukhti', 'ust', 'ustadz', 'ustadzah',
        'dr', 'drg', 'ir', 'prof', 'h', 'hj',
    ];

    /**
     * @return InterestCard
     */
    public function execute(Interest $interest, User $viewer): array
    {
        $interest->loadMissing(['sender.guardian.user', 'receiver.guardian.user']);

        $isSender = $interest->sender_id === $viewer->id;

        $candidate = $isSender ? $interest->receiver : $interest->sender;
        // A request does not grant access to the live profile or private CV fields.
        $counterpart = CaseAssignments::bound($interest)
            ? ['displayName' => $this->maskName($candidate), 'age' => null, 'occupation' => null, 'location' => null, 'guardianName' => null]
            : $this->counterpart($candidate);

        $hasEnded = $interest->status === Interest::STATUS_BERHENTI;

        return [
            'id' => $interest->id,
            'viewerRole' => $isSender ? 'sender' : 'receiver',
            'counterpart' => $counterpart,
            'message' => $interest->message,
            'status' => $interest->status,
            'currentStage' => $interest->current_stage,
            'receiverApproved' => $interest->receiver_approved_at !== null,
            // Penghentian oleh wali belum mengisi end_type; hanya untuk tampilan.
            'endType' => $hasEnded ? ($interest->end_type ?? Interest::END_TERMINATED) : null,
            'endReason' => $hasEnded ? ($interest->end_reason ?: null) : null,
            'daysLeft' => $this->daysLeft($interest),
            'isLocked' => Interest::userHasActiveProcess($viewer->id, $interest->id),
            'createdAt' => $interest->created_at?->toIso8601String(),
        ];
    }

    /**
     * Data calon yang sudah disamarkan, juga dipakai halaman Konfirmasi.
     *
     * @return Counterpart
     */
    public function counterpart(User $candidate): array
    {
        return [
            'displayName' => $this->maskName($candidate),
            'age' => is_numeric($candidate->age) ? (int) $candidate->age : null,
            'occupation' => $candidate->occupation,
            'location' => $candidate->location,
            'guardianName' => $this->guardianName($candidate),
        ];
    }

    private function daysLeft(Interest $interest): ?int
    {
        if (! $interest->isAwaitingResponse() || $interest->response_expires_at === null) {
            return null;
        }

        return max(0, (int) ceil(now()->diffInDays($interest->response_expires_at)));
    }

    /**
     * Contoh: "Nabila Sari, S.Ds." menjadi "Ukh N.S.".
     */
    private function maskName(User $user): string
    {
        $initials = collect(preg_split('/\s+/u', Str::before($user->name, ',')) ?: [])
            ->map(fn (string $word): string => (string) preg_replace('/[^\p{L}]/u', '', $word))
            ->reject(fn (string $word): bool => $word === ''
                || in_array(Str::lower($word), self::HONORIFICS, true))
            ->map(fn (string $word): string => Str::upper(Str::substr($word, 0, 1)).'.')
            ->implode('');

        $prefix = match ($user->gender) {
            'male' => 'Akh',
            'female' => 'Ukh',
            default => 'Calon',
        };

        return trim("{$prefix} {$initials}");
    }

    /**
     * Keterangan dalam kurung dibuang karena bisa memuat nama calon,
     * misalnya "Bpk. Sulaiman (Wali Zayd)".
     */
    private function guardianName(User $candidate): ?string
    {
        $name = $candidate->guardian?->user?->name;

        if ($name === null) {
            return null;
        }

        return trim((string) preg_replace('/\s*\([^)]*\)?/u', '', $name)) ?: null;
    }
}
