<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\Guardian;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class ChatController extends Controller
{
    public function index(Request $request, ?ChatRoom $room = null)
    {
        $user = $request->user();

        if (! $room) {
            $wardIds = Guardian::wardIdsFor($user->id);
            $participantIds = $wardIds->push($user->id)->unique()->values();

            $room = ChatRoom::whereHas('interest', function ($query) use ($participantIds) {
                $query->whereIn('sender_id', $participantIds)
                    ->orWhereIn('receiver_id', $participantIds);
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

        // Tentukan nama lawan bicara untuk header
        $partnerName = $interest->sender_id === $user->id
            ? $interest->receiver->name
            : $interest->sender->name;

        // Ambil nama kedua wali untuk sidebar
        $waliNames = Guardian::guardianNamesForWards([$interest->sender_id, $interest->receiver_id])
            ->join(' & ') ?: 'Belum terhubung';

        $messages = $room->messages->map(fn ($msg) => [
            'id' => $msg->id,
            'sender' => $msg->sender_id === $user->id ? 'me' : 'partner',
            'senderName' => $msg->sender_id === $user->id ? 'Anda' : $msg->sender->name,
            'senderRole' => $msg->sender_role,
            'time' => $msg->created_at?->format('H:i') ?? '',
            'createdAt' => $msg->created_at?->toIso8601String(),
            'content' => $msg->content,
        ]);

        return Inertia::render('chat/page', [
            'room' => [
                'id' => $room->id,
                'stage' => 'Tahap '.$interest->current_stage,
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
            'content' => ['required', 'string', 'max:2000'],
        ]);

        $user = $request->user();
        $interest = $room->interest;
        $isGuardian = Guardian::isGuardianOfAny($user->id, [$interest->sender_id, $interest->receiver_id]);

        $message = $room->messages()->create([
            'sender_id' => $user->id,
            'sender_role' => $isGuardian ? 'guardian' : 'candidate',
            'content' => $validated['content'],
        ]);

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }
}
