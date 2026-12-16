<?php

use App\Events\MessageSent;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);
    $this->freezeSecond();

    $this->sender = User::factory()->candidate()->male()->create();
    $this->receiver = User::factory()->candidate()->female()->create();
    $this->interest = Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 3,
    ]);
    $this->room = ChatRoom::create([
        'interest_id' => $this->interest->id,
        'status' => 'unlocked',
    ]);
    $this->message = Message::create([
        'room_id' => $this->room->id,
        'sender_id' => $this->sender->id,
        'sender_role' => 'candidate',
        'content' => 'Assalamualaikum.',
    ]);
});

test('chat page includes ISO-8601 createdAt timestamp for each message', function () {
    $this->actingAs($this->sender)
        ->get(route('chat', $this->room))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('chat/page')
            ->has('initialMessages', 1)
            ->where('initialMessages.0.time', $this->message->created_at->format('H:i'))
            ->where('initialMessages.0.createdAt', $this->message->created_at->toIso8601String()));
});

test('broadcasted MessageSent payload includes ISO-8601 createdAt timestamp', function () {
    $payload = (new MessageSent($this->message))->broadcastWith();

    expect($payload['message'])
        ->toMatchArray([
            'id' => $this->message->id,
            'time' => $this->message->created_at->format('H:i'),
            'createdAt' => $this->message->created_at->toIso8601String(),
            'content' => 'Assalamualaikum.',
        ]);
});
