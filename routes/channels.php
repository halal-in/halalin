<?php

use App\Models\ChatRoom;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function (User $user, int $id) {
    return (int) $user->id === $id;
});

Broadcast::channel('admin.moderation', function (User $user) {
    return $user->isModerator() && ! $user->isSanctioned();
}, ['guards' => ['admin']]);

Broadcast::channel('chat.room.{roomId}', function (User $user, int $roomId) {
    $room = ChatRoom::with('interest')->find($roomId);

    if (! $room) {
        return false;
    }

    return $user->can('view', $room);
});
