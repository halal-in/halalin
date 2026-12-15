<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\User;
use App\Services\Brandykeun\ActivePendampingResolver;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class ChatController extends Controller
{
    public function __construct(
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    public function index(Request $request, ?ChatRoom $room = null)
    {
        $user = $request->user();
        $wardIds = collect($this->pendampingResolver->wardUserIdsFor($user->id))
            ->merge(Guardian::where('user_id', $user->id)->pluck('ward_user_id'))
            ->unique()
            ->values();

        if (! $room) {
            $actorIds = $wardIds->concat([$user->id])->unique()->values();

            $room = ChatRoom::whereHas('interest', function ($query) use ($actorIds) {
                $query->whereIn('sender_id', $actorIds)
                    ->orWhereIn('receiver_id', $actorIds);
            })->latest()->first();

            if (! $room) {
                return Inertia::render('chat/page', [
                    'room' => null,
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

        // Ambil nama kedua wali untuk sidebar (baik tabel guardians maupun pendamping_associations)
        $guardianIds = array_values(array_unique(array_merge(
            $this->pendampingResolver->guardianUserIdsFor((int) $interest->sender_id),
            $this->pendampingResolver->guardianUserIdsFor((int) $interest->receiver_id),
        )));
        $waliNames = $guardianIds !== []
            ? User::whereIn('id', $guardianIds)->pluck('name')->join(' & ')
            : 'Belum terhubung';

        $messages = $room->messages->map(fn ($msg) => [
            'id' => $msg->id,
            'sender' => $msg->sender_id === $user->id ? 'me' : 'partner',
            'senderName' => $msg->sender_id === $user->id ? 'Anda' : $msg->sender->name,
            'senderRole' => $msg->sender_role,
            'time' => $msg->created_at->format('H:i'),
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
        Gate::authorize('sendMessage', $room);

        $validated = $request->validate([
            'content' => ['required', 'string', 'max:8000'],
            'is_encrypted' => ['nullable', 'boolean'],
            'iv' => ['nullable', 'string', 'max:64'],
            'key_version' => ['nullable', 'integer', 'min:1'],
            'ciphertext_sha256' => ['nullable', 'string', 'size:64'],
        ]);

        $user = $request->user();
        $isGuardian = Guardian::where('user_id', $user->id)->exists()
            || $this->pendampingResolver->wardUserIdsFor($user->id) !== [];

        $message = $room->messages()->create([
            'sender_id' => $user->id,
            'sender_role' => $isGuardian ? 'guardian' : 'candidate',
            'content' => $validated['content'],
            'is_encrypted' => (bool) ($validated['is_encrypted'] ?? false),
            'iv' => $validated['iv'] ?? null,
            'key_version' => (int) ($validated['key_version'] ?? 1),
            'ciphertext_sha256' => $validated['ciphertext_sha256'] ?? null,
        ]);

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }
}
