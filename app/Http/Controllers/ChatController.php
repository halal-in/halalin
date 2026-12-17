<?php

namespace App\Http\Controllers;

use App\Actions\Taaruf\CaseAssignments;
use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\Guardian;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class ChatController extends Controller
{
    public function index(Request $request, ?ChatRoom $room = null)
    {
        $user = $request->user();

        if (! $room) {
            $room = ChatRoom::whereHas('interest', fn ($query) => $query
                ->where('sender_id', $user->id)->orWhere('receiver_id', $user->id)
                ->orWhere(fn ($cases) => $cases->forGuardian($user)))
                ->latest()->first();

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
        $validated = $request->validate([
            'content' => ['required', 'string', 'max:2000'],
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
            ]);
        });

        broadcast(new MessageSent($message))->toOthers();

        return back();
    }
}
