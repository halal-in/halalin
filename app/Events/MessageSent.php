<?php

namespace App\Events;

use App\Actions\Taaruf\CaseAssignments;
use App\Models\Message;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    /**
     * Create a new event instance.
     */
    public function __construct(public Message $message)
    {
        $this->message->loadMissing('sender');
    }

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        $case = $this->message->room?->interest;
        if (! $case || ! CaseAssignments::current($case)) {
            return [];
        }

        return [
            new PrivateChannel('chat.room.'.$this->message->room_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'MessageSent';
    }

    public function broadcastWith(): array
    {
        return [
            'message' => [
                'id' => $this->message->id,
                'sender_id' => $this->message->sender_id,
                'senderName' => $this->message->sender->name,
                'senderRole' => $this->message->sender_role,
                'time' => $this->message->created_at?->format('H:i') ?? '',
                'createdAt' => $this->message->created_at?->toIso8601String(),
                'content' => $this->message->content,
                'isEncrypted' => (bool) $this->message->is_encrypted,
                'iv' => $this->message->iv,
                'keyVersion' => (int) ($this->message->key_version ?? 1),
                'ciphertextSha256' => $this->message->ciphertext_sha256,
            ],
        ];
    }
}
