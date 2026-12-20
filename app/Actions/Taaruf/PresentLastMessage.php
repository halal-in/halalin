<?php

namespace App\Actions\Taaruf;

use App\Models\Interest;
use App\Models\Message;
use App\Models\User;

/**
 * Pesan terakhir dari calon untuk arsip di halaman Berakhir.
 *
 * @phpstan-type LastMessage array{
 *     fromMe: bool,
 *     senderName: string,
 *     content: string,
 *     sentAt: string,
 * }
 */
class PresentLastMessage
{
    public function __construct(private PresentInterestCard $presenter) {}

    /**
     * @return LastMessage|null
     */
    public function execute(Interest $interest, User $viewer): ?array
    {
        $message = Message::query()
            ->whereRelation('room', 'interest_id', $interest->id)
            ->where('sender_role', 'candidate')
            ->whereIn('sender_id', [$interest->sender_id, $interest->receiver_id])
            ->latest()
            ->latest('id')
            ->first();

        if ($message === null) {
            return null;
        }

        $fromMe = $message->sender_id === $viewer->id;
        $counterpart = $interest->sender_id === $viewer->id
            ? $interest->receiver
            : $interest->sender;

        return [
            'fromMe' => $fromMe,
            'senderName' => $fromMe
                ? 'Anda'
                : $this->presenter->counterpart($counterpart)['displayName'],
            'content' => $message->content,
            'sentAt' => (string) $message->created_at?->toIso8601String(),
        ];
    }
}
