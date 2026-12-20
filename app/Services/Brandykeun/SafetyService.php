<?php

namespace App\Services\Brandykeun;

use App\Models\ChatRoom;
use App\Models\Message;
use App\Models\PhotoAccessGrant;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserReport;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class SafetyService
{
    /** @var list<string> */
    public const CATEGORIES = [
        'Penipuan / Permintaan Uang',
        'Pelecehan',
        'Konten Tidak Pantas',
        'Akun Palsu',
        'Di Bawah Umur',
        'Lainnya',
    ];

    /** @var array<string, 'kritis'|'tinggi'|'sedang'|'rendah'> */
    public const CATEGORY_URGENCY = [
        'Penipuan / Permintaan Uang' => 'kritis',
        'Pelecehan' => 'tinggi',
        'Di Bawah Umur' => 'tinggi',
        'Konten Tidak Pantas' => 'sedang',
        'Akun Palsu' => 'sedang',
        'Lainnya' => 'rendah',
    ];

    public function __construct(
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    /**
     * Determine whether a block exists in either direction between two users.
     */
    public function isBlockedBetween(int $userA, int $userB): bool
    {
        if ($userA <= 0 || $userB <= 0 || $userA === $userB) {
            return false;
        }

        return UserBlock::query()
            ->where(function (Builder $query) use ($userA, $userB): void {
                $query->where('blocker_id', $userA)->where('blocked_id', $userB);
            })
            ->orWhere(function (Builder $query) use ($userA, $userB): void {
                $query->where('blocker_id', $userB)->where('blocked_id', $userA);
            })
            ->exists();
    }

    /**
     * Submit a user report (either profile-level or tied to a chat room).
     *
     * @param  array<string, mixed>  $data
     *
     * @throws AuthorizationException
     * @throws ModelNotFoundException<User>|ModelNotFoundException<ChatRoom>
     * @throws ValidationException
     */
    public function submitReport(User $reporter, array $data, ?UploadedFile $attachment = null): UserReport
    {
        $reportedId = (int) ($data['reported_id'] ?? 0);
        if ($reportedId === (int) $reporter->id) {
            throw ValidationException::withMessages([
                'reported_id' => 'Anda tidak dapat melaporkan akun Anda sendiri.',
            ]);
        }

        $reported = User::query()->findOrFail($reportedId);

        $category = (string) ($data['category'] ?? '');
        if (! in_array($category, self::CATEGORIES, true)) {
            throw ValidationException::withMessages([
                'category' => 'Kategori laporan tidak valid.',
            ]);
        }

        [$reason, $otherReason] = $this->resolveReasonFields($category, $data);
        $urgency = self::CATEGORY_URGENCY[$category] ?? 'sedang';

        $chatRoomId = isset($data['chat_room_id']) && $data['chat_room_id'] !== ''
            ? (int) $data['chat_room_id']
            : null;

        $room = null;
        $evidenceMessages = null;

        if ($chatRoomId !== null) {
            $room = ChatRoom::with('interest')->findOrFail($chatRoomId);

            if (! Gate::forUser($reporter)->allows('view', $room)) {
                throw new AuthorizationException('Anda tidak berwenang mengakses ruang taaruf ini.');
            }

            $memberIds = $this->pendampingResolver->authorizedRoomMemberIds($room);
            $eligibleSubjectIds = array_values(array_filter(
                $memberIds,
                fn (int $id) => $id !== (int) $reporter->id,
            ));

            if (! in_array($reported->id, $eligibleSubjectIds, true)) {
                throw (new ModelNotFoundException)->setModel(User::class, [$reported->id]);
            }

            $evidenceMessages = $this->buildSanitizedEvidenceMessages(
                $room,
                is_array($data['evidence_messages'] ?? null) ? $data['evidence_messages'] : [],
            );
        }

        $evidencePath = $attachment !== null
            ? $attachment->store("reports/{$reporter->id}", 'local')
            : null;

        try {
            return DB::transaction(function () use (
                $reporter,
                $reported,
                $reason,
                $category,
                $urgency,
                $room,
                $evidencePath,
                $otherReason,
                $evidenceMessages,
            ): UserReport {
                $report = UserReport::create([
                    'reporter_id' => $reporter->id,
                    'reported_id' => $reported->id,
                    'reason' => $reason,
                    'category' => $category,
                    'urgency' => $urgency,
                    'status' => 'open',
                    'chat_room_id' => $room?->id,
                    'evidence_url' => $evidencePath,
                    'other_reason' => $otherReason,
                    'evidence_messages' => $evidenceMessages,
                ]);

                if ($room !== null && $room->status !== 'blocked') {
                    $room->update(['status' => 'blocked']);
                }

                return $report;
            });
        } catch (Throwable $exception) {
            if ($evidencePath !== null) {
                Storage::disk('local')->delete($evidencePath);
            }

            throw $exception;
        }
    }

    /**
     * Block a user, revoke active/pending photo grants between them, and freeze shared chat rooms.
     *
     * @throws ValidationException
     */
    public function blockUser(User $blocker, User $blocked, ?string $reason = null): UserBlock
    {
        if ((int) $blocker->id === (int) $blocked->id) {
            throw ValidationException::withMessages([
                'blocked_id' => 'Anda tidak dapat memblokir akun Anda sendiri.',
            ]);
        }

        $cleanReason = $reason !== null ? trim($reason) : null;
        if ($cleanReason === '') {
            $cleanReason = null;
        }

        return DB::transaction(function () use ($blocker, $blocked, $cleanReason): UserBlock {
            $block = UserBlock::firstOrCreate(
                [
                    'blocker_id' => $blocker->id,
                    'blocked_id' => $blocked->id,
                ],
                [
                    'reason' => $cleanReason,
                ],
            );

            $this->revokePhotoGrantsBetween($blocker->id, $blocked->id);
            $this->freezeSharedChatRooms($blocker->id, $blocked->id);

            return $block;
        });
    }

    /**
     * Remove a user block created by the blocker.
     */
    public function unblockUser(User $blocker, int $blockedUserId): void
    {
        UserBlock::query()
            ->where('blocker_id', $blocker->id)
            ->where('blocked_id', $blockedUserId)
            ->delete();
    }

    /**
     * Validate category-specific reason fields and ensure non-null `reason`.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: string, 1: string|null}
     *
     * @throws ValidationException
     */
    private function resolveReasonFields(string $category, array $data): array
    {
        $rawDescription = trim((string) ($data['description'] ?? $data['reason'] ?? ''));

        if ($category === 'Lainnya') {
            $rawOther = (string) ($data['other_reason'] ?? '');

            if (preg_match('/[\r\n]/', $rawOther) === 1) {
                throw ValidationException::withMessages([
                    'other_reason' => 'Alasan lainnya harus berupa satu baris teks tanpa baris baru.',
                ]);
            }

            $otherReason = trim($rawOther);
            if ($otherReason === '') {
                throw ValidationException::withMessages([
                    'other_reason' => 'Alasan lainnya wajib diisi.',
                ]);
            }

            if (mb_strlen($otherReason) > 100) {
                throw ValidationException::withMessages([
                    'other_reason' => 'Alasan lainnya maksimal 100 karakter.',
                ]);
            }

            return [$rawDescription !== '' ? $rawDescription : $otherReason, $otherReason];
        }

        return [$rawDescription !== '' ? $rawDescription : $category, null];
    }

    /**
     * Verify every reported message ID belongs to the room and build sanitized transcript items.
     *
     * @param  array<int, mixed>  $items
     * @return list<array{
     *     message_id: int,
     *     sender_id: int,
     *     sender_name: string,
     *     sent_at: string,
     *     plaintext: string,
     *     ciphertext_sha256: string|null,
     * }>|null
     *
     * @throws ValidationException
     */
    private function buildSanitizedEvidenceMessages(ChatRoom $room, array $items): ?array
    {
        if ($items === []) {
            return null;
        }

        $requestedIds = [];
        foreach ($items as $item) {
            if (! is_array($item) || ! isset($item['message_id'])) {
                throw ValidationException::withMessages([
                    'evidence_messages' => 'Format bukti pesan tidak valid.',
                ]);
            }

            $requestedIds[] = (int) $item['message_id'];
        }

        $dbMessages = Message::with('sender')
            ->where('room_id', $room->id)
            ->whereIn('id', array_unique($requestedIds))
            ->get()
            ->keyBy('id');

        $sanitized = [];
        $seen = [];

        foreach ($items as $item) {
            $messageId = (int) $item['message_id'];
            if (isset($seen[$messageId])) {
                continue;
            }

            /** @var Message|null $message */
            $message = $dbMessages->get($messageId);
            if ($message === null) {
                throw ValidationException::withMessages([
                    'evidence_messages' => 'Pesan bukti tidak berasal dari ruang taaruf yang dilaporkan.',
                ]);
            }

            $plaintext = mb_substr(trim((string) ($item['plaintext'] ?? '')), 0, 4000);
            if ($plaintext === '') {
                throw ValidationException::withMessages([
                    'evidence_messages' => 'Isi pesan bukti tidak boleh kosong.',
                ]);
            }

            $seen[$messageId] = true;
            $sanitized[] = [
                'message_id' => $message->id,
                'sender_id' => (int) $message->sender_id,
                'sender_name' => $message->sender?->name ?? 'Pengguna',
                'sent_at' => $message->created_at?->format('H:i') ?? '',
                'plaintext' => $plaintext,
                'ciphertext_sha256' => $message->ciphertext_sha256,
            ];
        }

        return $sanitized === [] ? null : $sanitized;
    }

    private function revokePhotoGrantsBetween(int $userA, int $userB): void
    {
        $photoGrantServiceClass = 'App\\Services\\Brandykeun\\PhotoGrantService';
        if (class_exists($photoGrantServiceClass) && method_exists($photoGrantServiceClass, 'revokeAllBetween')) {
            app($photoGrantServiceClass)->revokeAllBetween($userA, $userB, 'blocked');

            return;
        }

        PhotoAccessGrant::query()
            ->whereIn('status', ['pending_pendamping', 'active'])
            ->where(function (Builder $query) use ($userA, $userB): void {
                $query->where(function (Builder $sub) use ($userA, $userB): void {
                    $sub->where('owner_id', $userA)->where('recipient_id', $userB);
                })->orWhere(function (Builder $sub) use ($userA, $userB): void {
                    $sub->where('owner_id', $userB)->where('recipient_id', $userA);
                });
            })
            ->update([
                'status' => 'revoked',
                'revoked_at' => now(),
                'revoked_reason' => 'blocked',
            ]);
    }

    private function freezeSharedChatRooms(int $userA, int $userB): void
    {
        $sideA = array_values(array_unique(array_merge([$userA], $this->pendampingResolver->wardUserIdsFor($userA))));
        $sideB = array_values(array_unique(array_merge([$userB], $this->pendampingResolver->wardUserIdsFor($userB))));

        ChatRoom::query()
            ->where('status', '!=', 'blocked')
            ->whereHas('interest', function (Builder $query) use ($sideA, $sideB): void {
                $query->where(function (Builder $sub) use ($sideA, $sideB): void {
                    $sub->whereIn('sender_id', $sideA)->whereIn('receiver_id', $sideB);
                })->orWhere(function (Builder $sub) use ($sideA, $sideB): void {
                    $sub->whereIn('sender_id', $sideB)->whereIn('receiver_id', $sideA);
                });
            })
            ->update(['status' => 'blocked']);
    }
}
