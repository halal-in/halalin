<?php

namespace App\Http\Controllers;

use App\Actions\Taaruf\ActivateTaaruf;
use App\Actions\Taaruf\CaseAssignments;
use App\Events\MessageSent;
use App\Http\Requests\Guardian\AdvanceStageRequest;
use App\Http\Requests\Guardian\ApproveInterestRequest;
use App\Http\Requests\Guardian\PauseInterestRequest;
use App\Http\Requests\Guardian\StoreGuidanceRequest;
use App\Http\Requests\Guardian\TerminateInterestRequest;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\Message;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class GuardianPortalController extends Controller
{
    private const MAX_MESSAGES_PER_ROOM = 200;

    public function index(Request $request): Response
    {
        $user = $request->user();
        $cases = Interest::forGuardian($user)->latest()->get();
        $sides = $cases->mapWithKeys(fn (Interest $case) => [
            $case->id => CaseAssignments::wards($case, $user)->first(),
        ])->filter();

        $cases = $cases->whereIn('id', $sides->keys());
        $cases->load([
            'sender',
            'receiver',
            'chatRoom.messages' => fn ($query) => $query
                ->with('sender:id,name')
                ->latest('id')
                ->limit(self::MAX_MESSAGES_PER_ROOM),
        ]);

        $interests = $cases->map(function (Interest $item) use ($sides) {
            $isSenderSide = $sides[$item->id] === $item->sender_id;
            $ward = $isSenderSide ? $item->sender : $item->receiver;
            $counterpart = $isSenderSide ? $item->receiver : $item->sender;
            $stage = (int) $item->current_stage;

            $isStage4 = $stage === 4;
            $senderApprovedAt = $isStage4 ? $item->stage4_sender_approved_at : $item->sender_approved_at;
            $receiverApprovedAt = $isStage4 ? $item->stage4_receiver_approved_at : $item->receiver_approved_at;
            $senderGuardianApprovedAt = $isStage4 ? $item->stage4_sender_guardian_approved_at : $item->sender_guardian_approved_at;
            $receiverGuardianApprovedAt = $isStage4 ? $item->stage4_receiver_guardian_approved_at : $item->receiver_guardian_approved_at;

            $hasGuardianApproved = $isSenderSide
                ? ! is_null($senderGuardianApprovedAt)
                : ! is_null($receiverGuardianApprovedAt);

            $hasGuardianChatApproved = $isSenderSide
                ? ! is_null($item->sender_guardian_chat_approved_at)
                : ! is_null($item->receiver_guardian_chat_approved_at);

            $room = $item->chatRoom;

            return [
                'id' => $item->id,
                'status' => $item->status,
                'current_stage' => $stage,
                'stage_label' => $this->stageLabel($stage),
                'days_elapsed' => $item->created_at
                    ? (int) max(1, $item->created_at->diffInDays(now()) + 1)
                    : 1,
                'guardian_side' => $isSenderSide ? 'sender' : 'receiver',
                'end_reason' => $item->end_reason ?: null,
                'ward' => [
                    'id' => $ward?->id,
                    'name' => $ward?->name ?? 'Calon Dampingan',
                    'age' => $ward?->age,
                    'location' => $ward?->location,
                ],
                'counterpart' => [
                    'id' => $counterpart?->id,
                    'name' => $counterpart?->name ?? 'Calon Pasangan',
                    'age' => $counterpart?->age,
                    'location' => $counterpart?->location,
                ],
                'approvals' => [
                    'sender' => [
                        'approved' => ! is_null($senderApprovedAt),
                        'approved_at' => $senderApprovedAt?->translatedFormat('d M'),
                    ],
                    'receiver' => [
                        'approved' => ! is_null($receiverApprovedAt),
                        'approved_at' => $receiverApprovedAt?->translatedFormat('d M'),
                    ],
                    'sender_guardian' => [
                        'approved' => ! is_null($senderGuardianApprovedAt),
                        'approved_at' => $senderGuardianApprovedAt?->translatedFormat('d M'),
                    ],
                    'receiver_guardian' => [
                        'approved' => ! is_null($receiverGuardianApprovedAt),
                        'approved_at' => $receiverGuardianApprovedAt?->translatedFormat('d M'),
                    ],
                ],
                'chat_approvals' => [
                    'sender_guardian' => ! is_null($item->sender_guardian_chat_approved_at),
                    'receiver_guardian' => ! is_null($item->receiver_guardian_chat_approved_at),
                ],
                'has_guardian_approved' => $hasGuardianApproved,
                'has_guardian_chat_approved' => $hasGuardianChatApproved,
                'chat_room' => $room ? [
                    'id' => $room->id,
                    'status' => $room->status,
                    'remaining_time' => $room->expires_at?->isFuture()
                        ? $room->expires_at->diffForHumans()
                        : null,
                    'messages' => $room->messages
                        ->sortBy('id')
                        ->map(fn (Message $msg) => [
                            'id' => $msg->id,
                            'sender_id' => $msg->sender_id,
                            'sender_name' => $msg->sender?->name ?? 'Pengguna',
                            'sender_role' => $msg->sender_role,
                            'is_guardian' => $msg->sender_role === 'guardian',
                            'topic_tag' => $msg->sender_role === 'guardian' ? 'Arahan Wali' : null,
                            'body' => $msg->content,
                            'isEncrypted' => (bool) $msg->is_encrypted,
                            'iv' => $msg->iv,
                            'keyVersion' => (int) ($msg->key_version ?? 1),
                            'ciphertextSha256' => $msg->ciphertext_sha256,
                            'created_at' => $msg->created_at?->format('H:i') ?? '',
                        ])
                        ->values(),
                ] : null,
            ];
        })->values();

        $requestedInterestId = $request->integer('interest');
        $activeInterestId = $requestedInterestId > 0 && $interests->contains('id', $requestedInterestId)
            ? $requestedInterestId
            : ($interests->first()['id'] ?? null);

        return Inertia::render('guardian/portal', [
            'interests' => $interests,
            'activeInterestId' => $activeInterestId,
        ]);
    }

    public function approve(
        ApproveInterestRequest $request,
        Interest $interest,
        ActivateTaaruf $activateTaaruf,
    ): RedirectResponse {
        $interest->markExpiredIfNeeded();

        $user = $request->user();

        $outcome = DB::transaction(function () use ($interest, $user): array {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();
            abort_unless($locked, 404);
            $wardIds = CaseAssignments::wards($locked, $user);
            abort_if($wardIds->isEmpty(), 403);

            if ($locked->status === Interest::STATUS_BERHENTI) {
                return ['type' => 'error', 'message' => 'Sesi ta’aruf sudah berakhir dan tidak dapat disetujui.', 'activate' => false];
            }

            $isSenderSide = $wardIds->contains($locked->sender_id);
            $isReceiverSide = $wardIds->contains($locked->receiver_id);

            if (! $isSenderSide && ! $isReceiverSide) {
                return ['type' => 'error', 'message' => 'Anda tidak terdaftar sebagai wali pada sesi ini.', 'activate' => false];
            }

            $stage = (int) $locked->current_stage;

            if ($stage === 4) {
                if ($locked->status !== Interest::STATUS_LANJUT) {
                    return ['type' => 'error', 'message' => 'Persetujuan Khithbah hanya dapat dicatat saat sesi berstatus aktif (LANJUT).', 'activate' => false];
                }

                if ($isSenderSide && is_null($locked->stage4_sender_guardian_approved_at)) {
                    $locked->stage4_sender_guardian_approved_at = now();
                }

                if ($isReceiverSide && is_null($locked->stage4_receiver_guardian_approved_at)) {
                    $locked->stage4_receiver_guardian_approved_at = now();
                }

                $locked->save();

                if ($locked->isStage4FourPartyApproved()) {
                    $locked->update([
                        'serious_proposed_at' => $locked->serious_proposed_at ?? now(),
                    ]);

                    ChatRoom::where('interest_id', $locked->id)
                        ->update(['status' => 'locked']);
                }

                return ['type' => 'success', 'message' => 'Persetujuan Khithbah dari wali berhasil dicatat.', 'activate' => false];
            }

            if ($stage !== 1 || $locked->status !== Interest::STATUS_JEDA) {
                return ['type' => 'error', 'message' => 'Persetujuan awal wali hanya berlaku pada Tahap 1.', 'activate' => false];
            }

            if ($isSenderSide && is_null($locked->sender_guardian_approved_at)) {
                $locked->sender_guardian_approved_at = now();
            }

            if ($isReceiverSide && is_null($locked->receiver_guardian_approved_at)) {
                $locked->receiver_guardian_approved_at = now();
            }

            $locked->save();

            return ['type' => 'success', 'message' => 'Restu dan persetujuan wali berhasil dicatat.', 'activate' => true];
        });

        if ($outcome['activate']) {
            $activateTaaruf->execute($interest->refresh());
        }

        $this->flashToast($outcome['type'], $outcome['message']);

        return back();
    }

    public function pause(PauseInterestRequest $request, Interest $interest): RedirectResponse
    {
        $outcome = DB::transaction(function () use ($interest, $request): array {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();
            abort_unless($locked && $request->user()->can('pause', $locked), 403);

            if ($locked->status === Interest::STATUS_BERHENTI) {
                return ['type' => 'error', 'message' => 'Sesi ta’aruf sudah berakhir.'];
            }

            if ($locked->status === Interest::STATUS_LANJUT) {
                $locked->update(['status' => Interest::STATUS_JEDA]);

                return ['type' => 'success', 'message' => 'Sesi dijeda sementara untuk musyawarah keluarga.'];
            }

            if ((int) $locked->current_stage >= 2) {
                $locked->update(['status' => Interest::STATUS_LANJUT]);

                return ['type' => 'success', 'message' => 'Sesi ta’aruf dilanjutkan kembali.'];
            }

            return ['type' => 'info', 'message' => 'Sesi tetap dijeda sambil menunggu persetujuan keempat pihak.'];
        });

        $this->flashToast($outcome['type'], $outcome['message']);

        return back();
    }

    public function sendGuidance(StoreGuidanceRequest $request, ChatRoom $chatRoom): RedirectResponse
    {
        $validated = $request->validated();

        $message = DB::transaction(function () use ($chatRoom, $request, $validated) {
            $case = Interest::lockForUpdate()->findOrFail($chatRoom->interest_id);
            abort_unless($request->user()->can('sendGuidance', $case) && $chatRoom->refresh()->status === 'unlocked', 403);

            return Message::create([
                'room_id' => $chatRoom->id,
                'sender_id' => $request->user()->id,
                'sender_role' => 'guardian',
                'content' => $validated['body'],
                'is_encrypted' => (bool) ($validated['is_encrypted'] ?? false),
                'iv' => $validated['iv'] ?? null,
                'key_version' => (int) ($validated['key_version'] ?? 1),
                'ciphertext_sha256' => $validated['ciphertext_sha256'] ?? null,
            ]);
        });

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }

    public function terminate(TerminateInterestRequest $request, Interest $interest): RedirectResponse
    {
        $user = $request->user();
        $reason = $request->validated('end_reason');

        $terminated = DB::transaction(function () use ($interest, $user, $reason): bool {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();
            abort_unless($locked && $user->can('terminate', $locked), 403);

            if ($locked->status === Interest::STATUS_BERHENTI) {
                return false;
            }

            $locked->update([
                'status' => Interest::STATUS_BERHENTI,
                'end_type' => Interest::END_TERMINATED,
                'end_reason' => $reason,
                'ended_by' => $user->id,
                'ended_at' => now(),
            ]);

            ChatRoom::where('interest_id', $locked->id)->update(['status' => 'blocked']);

            return true;
        });

        if (! $terminated) {
            $this->flashToast('error', 'Sesi ta’aruf sudah berakhir sebelumnya.');

            return back();
        }

        $this->flashToast('success', 'Proses ta’aruf telah dihentikan secara santun oleh Wali.');

        return back();
    }

    public function advanceStage(AdvanceStageRequest $request, Interest $interest): RedirectResponse
    {
        $user = $request->user();

        /** @var array{type: string, message: string, broadcastMessage: Message|null} $outcome */
        $outcome = DB::transaction(function () use ($interest, $user): array {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();
            abort_unless($locked, 404);
            $wardIds = CaseAssignments::wards($locked, $user);
            abort_if($wardIds->isEmpty(), 403);

            if ($locked->status !== Interest::STATUS_LANJUT) {
                return [
                    'type' => 'error',
                    'message' => 'Tahap hanya dapat dinaikkan saat status ta’aruf aktif (LANJUT).',
                    'broadcastMessage' => null,
                ];
            }

            $currentStage = (int) $locked->current_stage;

            if ($currentStage === 2) {
                $isSenderSide = $wardIds->contains($locked->sender_id);
                $isReceiverSide = $wardIds->contains($locked->receiver_id);

                if ($isSenderSide && is_null($locked->sender_guardian_chat_approved_at)) {
                    $locked->sender_guardian_chat_approved_at = now();
                }

                if ($isReceiverSide && is_null($locked->receiver_guardian_chat_approved_at)) {
                    $locked->receiver_guardian_chat_approved_at = now();
                }

                $locked->save();

                if (is_null($locked->sender_guardian_chat_approved_at)
                    || is_null($locked->receiver_guardian_chat_approved_at)) {
                    return [
                        'type' => 'info',
                        'message' => 'Persetujuan pembukaan ruang dicatat. Menunggu persetujuan wali pihak lainnya.',
                        'broadcastMessage' => null,
                    ];
                }

                $locked->update(['current_stage' => 3]);

                $room = ChatRoom::firstOrCreate(
                    ['interest_id' => $locked->id],
                    ['status' => 'unlocked', 'expires_at' => now()->addDays(7)],
                );

                $room->update([
                    'status' => 'unlocked',
                    'expires_at' => $room->expires_at ?? now()->addDays(7),
                ]);

                $systemMessage = Message::create([
                    'room_id' => $room->id,
                    'sender_id' => $user->id,
                    'sender_role' => 'system',
                    'content' => 'Kedua wali telah menyepakati pembukaan ruang ta’aruf untuk kedua calon (Tahap 3).',
                ]);

                return [
                    'type' => 'success',
                    'message' => 'Ruang ta’aruf Tahap 3 berhasil dibuka untuk kedua calon.',
                    'broadcastMessage' => $systemMessage,
                ];
            }

            if ($currentStage === 3) {
                $locked->update([
                    'current_stage' => 4,
                ]);

                $room = ChatRoom::where('interest_id', $locked->id)->first();
                $systemMessage = null;

                if ($room) {
                    $systemMessage = Message::create([
                        'room_id' => $room->id,
                        'sender_id' => $user->id,
                        'sender_role' => 'system',
                        'content' => 'Wali mengajukan kelanjutan ke Tahap 4 (Persetujuan Khithbah empat pihak).',
                    ]);
                }

                return [
                    'type' => 'success',
                    'message' => 'Proses dilanjutkan ke Tahap 4 (Persetujuan Khithbah).',
                    'broadcastMessage' => $systemMessage,
                ];
            }

            return [
                'type' => 'error',
                'message' => 'Tahap saat ini tidak dapat dinaikkan lagi.',
                'broadcastMessage' => null,
            ];
        });

        if ($outcome['broadcastMessage'] instanceof Message) {
            broadcast(new MessageSent($outcome['broadcastMessage']))->toOthers();
        }

        $this->flashToast($outcome['type'], $outcome['message']);

        return back();
    }

    private function flashToast(string $type, string $message): void
    {
        Inertia::flash('toast', [
            'type' => $type,
            'message' => $message,
        ]);
    }

    private function stageLabel(int $stage): string
    {
        return match ($stage) {
            1 => 'Tahap 1 · Persetujuan empat pihak',
            2 => 'Tahap 2 · Diskusi visi & misi keluarga',
            3 => 'Tahap 3 · Ta’aruf terarah',
            4 => 'Tahap 4 · Persetujuan khithbah',
            default => 'Tahap '.$stage,
        };
    }
}
