<?php

namespace App\Http\Controllers;

use App\Actions\Taaruf\CaseAssignments;
use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Support\AccountProgress;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class ChatController extends Controller
{
    public function index(Request $request, ?ChatRoom $room = null)
    {
        $user = $request->user();
        $wardIds = Guardian::wardIdsFor($user->id);

        if (! $room) {
            $room = ChatRoom::whereHas('interest', fn ($query) => $query
                ->where('sender_id', $user->id)->orWhere('receiver_id', $user->id)
                ->orWhere(fn ($cases) => $cases->forGuardian($user)))
                ->latest()->first();

            if (! $room) {
                return Inertia::render('chat/page', [
                    'room' => null,
                    'onboarding' => AccountProgress::onboardingPrompt($user),
                    'initialMessages' => [],
                    'partnerName' => '-',
                    'waliNames' => '-',
                ]);
            }
        }

        Gate::authorize('view', $room);

        $room->load([
            'interest.sender',
            'interest.receiver',
            'messages.sender',
        ]);

        $interest = $room->interest;

        // Tentukan lawan bicara (untuk kandidat: pasangan; untuk wali: pihak lawan dari ward)
        $isSenderSide = $interest->sender_id === $user->id
            || $wardIds->contains($interest->sender_id);
        $partnerUser = $isSenderSide ? $interest->receiver : $interest->sender;
        $partnerName = $partnerUser->name;
        $partnerId = $partnerUser->id;

        // Ambil nama kedua wali untuk sidebar
        $names = CaseAssignments::bound($interest)
            ? CaseAssignments::pair($interest)->pluck('pendamping.name')
            : Guardian::guardianNamesForWards([$interest->sender_id, $interest->receiver_id]);
        $waliNames = $names->join(' & ') ?: 'Belum terhubung';

        $messages = $room->messages->map(fn ($msg) => [
            'id' => $msg->id,
            'sender' => $msg->sender_id === $user->id ? 'me' : 'partner',
            'senderName' => $msg->sender_id === $user->id ? 'Anda' : $msg->sender->name,
            'senderRole' => $msg->sender_role,
            'time' => $msg->created_at?->format('H:i') ?? '',
            'createdAt' => $msg->created_at?->toIso8601String(),
            'content' => $msg->content,
            'isEncrypted' => (bool) $msg->is_encrypted,
            'iv' => $msg->iv,
            'keyVersion' => (int) ($msg->key_version ?? 1),
            'ciphertextSha256' => $msg->ciphertext_sha256,
        ]);

        return Inertia::render('chat/page', [
            'room' => [
                'id' => $room->id,
                'stage' => 'Tahap '.$interest->current_stage,
                'status' => $room->status,
                'partnerId' => $partnerId,
                'canSendMessage' => $user->can('sendMessage', $room),
            ],
            'partnerName' => $partnerName,
            'waliNames' => $waliNames,
            'initialMessages' => $messages,
        ]);
    }

    public function storeMessage(Request $request, ChatRoom $room)
    {
        $validated = $request->validate([
            'content' => ['required', 'string', 'max:8000'],
            'is_encrypted' => ['nullable', 'boolean'],
            'iv' => ['nullable', 'string', 'max:64'],
            'key_version' => ['nullable', 'integer', 'min:1'],
            'ciphertext_sha256' => ['nullable', 'string', 'size:64'],
        ]);

        $message = DB::transaction(function () use ($room, $request, $validated) {
            $interest = $room->interest()->lockForUpdate()->firstOrFail();
            $room->refresh()->setRelation('interest', $interest);
            Gate::authorize('sendMessage', $room);
            $user = $request->user();

            return $room->messages()->create([
                'sender_id' => $user->id,
                'sender_role' => CaseAssignments::wards($interest, $user)->isNotEmpty() ? 'guardian' : 'candidate',
                'content' => $validated['content'],
                'is_encrypted' => (bool) ($validated['is_encrypted'] ?? false),
                'iv' => $validated['iv'] ?? null,
                'key_version' => (int) ($validated['key_version'] ?? 1),
                'ciphertext_sha256' => $validated['ciphertext_sha256'] ?? null,
            ]);
        });

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }
}
