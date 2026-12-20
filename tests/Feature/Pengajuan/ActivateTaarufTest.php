<?php

use App\Actions\Taaruf\ActivateTaaruf;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->makeInterest = fn (array $attributes = []) => Interest::create([
        'sender_id' => User::factory()->candidate()->male()->create()->id,
        'receiver_id' => User::factory()->candidate()->female()->create()->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'sender_approved_at' => now(),
        'receiver_approved_at' => now(),
        'sender_guardian_approved_at' => now(),
        'receiver_guardian_approved_at' => now(),
        ...$attributes,
    ])->refresh();
    $this->activate = fn (Interest $interest) => app(ActivateTaaruf::class)->execute($interest);
});

test('activates a four-party approved interest with a locked room', function () {
    $interest = ($this->makeInterest)();

    expect(($this->activate)($interest))->toBeTrue()
        ->and($interest->status)->toBe(Interest::STATUS_LANJUT)
        ->and($interest->current_stage)->toBe(2);

    $rooms = ChatRoom::where('interest_id', $interest->id)->get();
    expect($rooms)->toHaveCount(1)
        ->and($rooms->first()->status)->toBe('locked')
        ->and($rooms->first()->expires_at)->toBeNull();
});

test('is idempotent', function () {
    $interest = ($this->makeInterest)();

    expect(($this->activate)($interest))->toBeTrue()
        ->and(($this->activate)($interest))->toBeFalse()
        ->and(($this->activate)(Interest::findOrFail($interest->id)))->toBeFalse()
        ->and(ChatRoom::where('interest_id', $interest->id)->count())->toBe(1)
        ->and($interest->refresh()->current_stage)->toBe(2);
});

test('acts on the database state, not a stale model', function () {
    $interest = ($this->makeInterest)();
    $stale = Interest::findOrFail($interest->id);
    ($this->activate)($interest);

    expect(($this->activate)($stale))->toBeFalse()
        ->and(ChatRoom::where('interest_id', $interest->id)->count())->toBe(1);
});

test('keeps the status of an existing room', function (string $status) {
    $interest = ($this->makeInterest)();
    ChatRoom::create(['interest_id' => $interest->id, 'status' => $status]);

    expect(($this->activate)($interest))->toBeTrue()
        ->and(ChatRoom::where('interest_id', $interest->id)->sole()->status)->toBe($status);
})->with(['unlocked', 'blocked']);

test('does nothing until all four parties approve', function (string $missing) {
    $interest = ($this->makeInterest)([$missing => null]);

    expect(($this->activate)($interest))->toBeFalse()
        ->and($interest->refresh()->status)->toBe(Interest::STATUS_JEDA)
        ->and($interest->current_stage)->toBe(1)
        ->and(ChatRoom::count())->toBe(0);
})->with([
    'sender_approved_at',
    'receiver_approved_at',
    'sender_guardian_approved_at',
    'receiver_guardian_approved_at',
]);

test('does nothing outside JEDA stage 1', function (array $attributes) {
    $interest = ($this->makeInterest)($attributes);
    $before = $interest->getAttributes();

    expect(($this->activate)($interest))->toBeFalse()
        ->and(Interest::findOrFail($interest->id)->getAttributes())->toEqual($before)
        ->and(ChatRoom::count())->toBe(0);
})->with([
    'dijeda wali' => [['current_stage' => 2]],
    'lanjut' => [['status' => Interest::STATUS_LANJUT, 'current_stage' => 3]],
    'berhenti' => [['status' => Interest::STATUS_BERHENTI, 'end_type' => Interest::END_DECLINED]],
]);
