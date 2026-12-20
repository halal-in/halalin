<?php

namespace App\Notifications\Channels;

use Illuminate\Notifications\Channels\BroadcastChannel;
use Illuminate\Notifications\Notification;

class SafeBroadcastChannel extends BroadcastChannel
{
    public function send($notifiable, Notification $notification)
    {
        return rescue(fn () => parent::send($notifiable, $notification), report: false);
    }
}
