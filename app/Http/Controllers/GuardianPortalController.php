<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Http\Requests\Guardian\ApproveInterestRequest;
use App\Http\Requests\Guardian\StoreGuidanceRequest;
use App\Http\Requests\Guardian\TerminateInterestRequest;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GuardianPortalController extends Controller
{
    public function index(Request $request, ?Interest $interest = null): Response
    {
        $user = $request->user();
        $wardIds = Guardian::where('user_id', $user->id)->pluck('ward_user_id');

        $interestsQuery = $wardIds->isNotEmpty()
            ? Interest::with(['sender', 'receiver', 'chatRoom.messages.sender'])
                ->where(function ($query) use ($wardIds) {
                    $query->whereIn('sender_id', $wardIds)
                        ->orWhereIn('receiver_id', $wardIds);
                })
                ->latest()
                ->get()
            : collect();

        $interests = $interestsQuery->map(function (Interest $item) use ($wardIds, $user) {
            $isSenderSide = $wardIds->contains($item->sender_id);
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
                    'id' => $ward->id,
                    'name' => $ward->name,
                    'email' => $ward->email,
                    'age' => $ward->age,
                    'location' => $ward->location,
                ],
                'counterpart' => [
                    'id' => $counterpart->id,
                    'name' => $counterpart->name,
                    'age' => $counterpart->age,
                    'location' => $counterpart->location,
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
                'has_guardian_approved' => $hasGuardianApproved,
                'chat_room' => $room ? [
                    'id' => $room->id,
                    'status' => $room->status,
                    'remaining_time' => $room->expires_at?->isFuture()
                        ? $room->expires_at->diffForHumans()
                        : null,
                    'messages' => $room->messages->map(fn (Message $msg) => [
                        'id' => $msg->id,
                        'sender_id' => $msg->sender_id,
                        'sender_name' => $msg->sender->name,
                        'sender_role' => $msg->sender_role,
                        'is_guardian' => $msg->sender_role === 'guardian' || $msg->sender_id === $user->id,
                        'topic_tag' => $msg->sender_role === 'guardian' ? 'Arahan Wali' : null,
                        'body' => $msg->content,
                        'created_at' => $msg->created_at?->format('H:i') ?? '',
                    ])->values(),
                ] : null,
            ];
        })->values();

        $activeInterestId = $interest && $interests->contains('id', $interest->id)
            ? $interest->id
            : ($interests->first()['id'] ?? null);

        return Inertia::render('guardian/portal', [
            'interests' => $interests,
            'activeInterestId' => $activeInterestId,
        ]);
    }

    public function approve(ApproveInterestRequest $request, Interest $interest): RedirectResponse
    {
<<<<<<< HEAD
        if ($interest->current_stage === 4) {
            $interest->stage4_receiver_guardian_approved_at = now();
            $interest->save();

            if ($interest->isStage4FourPartyApproved()) {
                $interest->update([
                    'serious_proposed_at' => now(),
                ]);

                ChatRoom::where('interest_id', $interest->id)
                    ->update(['status' => 'locked']);
            }

            return back()->with('success', 'Persetujuan Khithbah dari wali berhasil dicatat.');
        }

        $interest->receiver_guardian_approved_at = now();
        $interest->save();

        if ($interest->isFourPartyApproved()) {
            $interest->update(['status' => 'LANJUT']);

            ChatRoom::firstOrCreate(
                ['interest_id' => $interest->id],
                ['status' => 'unlocked']
            );
=======
        $user = $request->user();
        $wardIds = Guardian::where('user_id', $user->id)->pluck('ward_user_id');
        $isSenderSide = $wardIds->contains($interest->sender_id);

        if ((int) $interest->current_stage === 4) {
            if ($isSenderSide) {
                $interest->stage4_sender_guardian_approved_at = now();
            } else {
                $interest->stage4_receiver_guardian_approved_at = now();
            }
            $interest->save();
        } else {
            if ($isSenderSide) {
                $interest->sender_guardian_approved_at = now();
            } else {
                $interest->receiver_guardian_approved_at = now();
            }
            $interest->save();

            if ($interest->isFourPartyApproved()) {
                $interest->update([
                    'status' => 'LANJUT',
                    'current_stage' => max(2, (int) $interest->current_stage),
                ]);
                ChatRoom::where('interest_id', $interest->id)->update(['status' => 'unlocked']);
            }
>>>>>>> fe603f4896480f4120d99d72107843078b787ea8
        }

        return back()->with('success', 'Restu dan persetujuan wali berhasil dicatat.');
    }

    public function pause(ApproveInterestRequest $request, Interest $interest): RedirectResponse
    {
        $interest->update([
            'status' => 'JEDA',
        ]);

        return back()->with('success', 'Sesi dijeda sementara untuk musyawarah keluarga.');
    }

    public function sendGuidance(StoreGuidanceRequest $request, ChatRoom $chatRoom): RedirectResponse
    {
        $message = Message::create([
            'room_id' => $chatRoom->id,
            'sender_id' => $request->user()->id,
            'sender_role' => 'guardian',
            'content' => $request->validated('body'),
        ]);

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }

    public function terminate(TerminateInterestRequest $request, Interest $interest): RedirectResponse
    {
        $interest->update([
            'status' => 'BERHENTI',
            'end_reason' => $request->validated('end_reason'),
        ]);

        ChatRoom::where('interest_id', $interest->id)->update(['status' => 'blocked']);

        return back()->with('success', 'Proses ta’aruf telah dihentikan secara santun oleh Wali.');
    }

    public function advanceStage(ApproveInterestRequest $request, Interest $interest): RedirectResponse
    {
        if ($interest->status !== 'LANJUT') {
            return back()->with('error', 'Tahap hanya dapat dinaikkan saat status ta’aruf aktif (LANJUT).');
        }

        $currentStage = (int) $interest->current_stage;

        if ($currentStage === 2) {
            $interest->update(['current_stage' => 3]);

            $room = ChatRoom::firstOrCreate(
                ['interest_id' => $interest->id],
                ['status' => 'unlocked', 'expires_at' => now()->addDays(7)],
            );

            $room->update([
                'status' => 'unlocked',
                'expires_at' => $room->expires_at ?? now()->addDays(7),
            ]);

            $systemMessage = Message::create([
                'room_id' => $room->id,
                'sender_id' => $request->user()->id,
                'sender_role' => 'system',
                'content' => 'Wali telah menyepakati pembukaan ruang ta’aruf untuk kedua calon (Tahap 3).',
            ]);

            broadcast(new MessageSent($systemMessage))->toOthers();

            return back()->with('success', 'Ruang ta’aruf Tahap 3 berhasil dibuka untuk kedua calon.');
        }

        if ($currentStage === 3) {
            $interest->update([
                'current_stage' => 4,
                'serious_proposed_at' => now(),
            ]);

            $room = ChatRoom::where('interest_id', $interest->id)->first();
            if ($room) {
                $systemMessage = Message::create([
                    'room_id' => $room->id,
                    'sender_id' => $request->user()->id,
                    'sender_role' => 'system',
                    'content' => 'Wali mengajukan kelanjutan ke Tahap 4 (Persetujuan Khithbah empat pihak).',
                ]);

                broadcast(new MessageSent($systemMessage))->toOthers();
            }

            return back()->with('success', 'Proses dilanjutkan ke Tahap 4 (Persetujuan Khithbah).');
        }

        return back()->with('error', 'Tahap saat ini tidak dapat dinaikkan lagi.');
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
