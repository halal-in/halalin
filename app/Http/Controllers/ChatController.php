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
            $wardIds = Guardian::where('user_id', $user->id)->pluck('ward_user_id');

            $room = ChatRoom::whereHas('interest', function ($query) use ($user, $wardIds) {
                $query->whereIn('sender_id', $wardIds->push($user->id))
                    ->orWhereIn('receiver_id', $wardIds->push($user->id));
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
        $guardians = Guardian::with('user')
            ->whereIn('ward_user_id', [$interest->sender_id, $interest->receiver_id])
            ->get();
        $waliNames = $guardians->pluck('user.name')->join(' & ') ?: 'Belum terhubung';

        $messages = $room->messages->map(fn ($msg) => [
            'id' => $msg->id,
            'sender' => $msg->sender_id === $user->id ? 'me' : 'partner',
            'senderName' => $msg->sender_id === $user->id ? 'Anda' : $msg->sender->name,
            'senderRole' => $msg->sender_role,
            'time' => $msg->created_at->format('H:i'),
            'content' => $msg->content,
        ]);

        return Inertia::render('chat/page', [
            'room' => [
                'id' => $room->id,
                'stage' => 'Tahap ' . $interest->current_stage,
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
        $isGuardian = Guardian::where('user_id', $user->id)->exists();

        $message = $room->messages()->create([
            'sender_id' => $user->id,
            'sender_role' => $isGuardian ? 'guardian' : 'candidate',
            'content' => $validated['content'],
        ]);

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }
}
