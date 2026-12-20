<?php

use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->freezeSecond();
    $this->sender = User::factory()->candidate()->male()->create();
    $this->receiver = User::factory()->candidate()->female()->create();
    $this->makeInterest = fn (array $attributes = []) => Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'response_expires_at' => now()->addDays(config('taaruf.response_deadline_days')),
        ...$attributes,
    ])->refresh();
});

test('isResponseExpired follows the response deadline', function (?int $offsetSeconds, bool $expected) {
    $interest = ($this->makeInterest)([
        'response_expires_at' => $offsetSeconds === null ? null : now()->addSeconds($offsetSeconds),
    ]);

    expect($interest->isResponseExpired())->toBe($expected);
})->with([
    'tanpa batas' => [null, false],
    'belum lewat' => [1, false],
    'tepat di batas' => [0, true],
    'sudah lewat' => [-1, true],
]);

test('isAwaitingResponse is limited to unanswered stage 1 interests', function (array $attributes, bool $expected) {
    expect(($this->makeInterest)($attributes)->isAwaitingResponse())->toBe($expected);
})->with([
    'menunggu calon' => [[], true],
    'menunggu wali' => [['receiver_approved_at' => '2026-01-01'], false],
    'dijeda wali' => [['current_stage' => 2], false],
    'lanjut' => [['status' => 'LANJUT', 'current_stage' => 2], false],
    'berhenti' => [['status' => 'BERHENTI'], false],
]);

test('markExpiredIfNeeded ends an overdue unanswered interest', function () {
    $interest = ($this->makeInterest)(['response_expires_at' => now()->subSecond()]);

    expect($interest->markExpiredIfNeeded())->toBeTrue();

    $interest = Interest::findOrFail($interest->id);
    expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($interest->end_type)->toBe(Interest::END_EXPIRED)
        ->and($interest->ended_at->equalTo(now()))->toBeTrue()
        ->and($interest->ended_by)->toBeNull();
});

test('markExpiredIfNeeded leaves other interests untouched', function (array $attributes) {
    $interest = ($this->makeInterest)($attributes);
    $before = $interest->getAttributes();

    expect($interest->markExpiredIfNeeded())->toBeFalse()
        ->and(Interest::findOrFail($interest->id)->getAttributes())->toEqual($before);
})->with([
    'belum lewat' => [[]],
    'tanpa batas' => [['response_expires_at' => null]],
    'sudah diterima' => [['response_expires_at' => '2020-01-01', 'receiver_approved_at' => '2020-01-01']],
    'dijeda wali' => [['response_expires_at' => '2020-01-01', 'current_stage' => 2]],
    'sudah ditolak' => [['response_expires_at' => '2020-01-01', 'status' => 'BERHENTI', 'end_type' => 'declined']],
]);

test('markExpiredIfNeeded does not overwrite an answer saved by another request', function () {
    $stale = ($this->makeInterest)(['response_expires_at' => now()->subSecond()]);
    Interest::findOrFail($stale->id)->update(['receiver_approved_at' => now()->subMinute()]);

    expect($stale->markExpiredIfNeeded())->toBeFalse()
        ->and($stale->status)->toBe(Interest::STATUS_JEDA)
        ->and($stale->receiver_approved_at)->not->toBeNull();
});

test('active scope', function (array $attributes, bool $expected) {
    ($this->makeInterest)($attributes);

    expect(Interest::query()->active()->exists())->toBe($expected);
})->with([
    'menunggu' => [[], true],
    'menunggu tanpa batas' => [['response_expires_at' => null], true],
    'menunggu lewat batas' => [['response_expires_at' => '2020-01-01'], false],
    'diterima, batas jawab lewat' => [['response_expires_at' => '2020-01-01', 'receiver_approved_at' => '2020-01-01'], true],
    'dijeda wali, batas jawab lewat' => [['response_expires_at' => '2020-01-01', 'current_stage' => 2], true],
    'lanjut' => [['status' => 'LANJUT', 'current_stage' => 2], true],
    'berhenti' => [['status' => 'BERHENTI'], false],
]);

test('active scope and the model agree exactly at the deadline', function () {
    $interest = ($this->makeInterest)(['response_expires_at' => now()]);

    expect(Interest::query()->active()->exists())->toBeFalse()
        ->and($interest->isResponseExpired())->toBeTrue();
});

test('userHasActiveProcess', function (array $attributes, bool $senderLocked, bool $receiverLocked) {
    ($this->makeInterest)($attributes);

    expect(Interest::userHasActiveProcess($this->sender->id))->toBe($senderLocked)
        ->and(Interest::userHasActiveProcess($this->receiver->id))->toBe($receiverLocked);
})->with([
    'penerima belum menjawab' => [[], true, false],
    'penerima sudah menerima' => [['receiver_approved_at' => '2026-01-01'], true, true],
    'berhenti' => [['status' => 'BERHENTI', 'receiver_approved_at' => '2026-01-01'], false, false],
    'kedaluwarsa' => [['response_expires_at' => '2020-01-01'], false, false],
]);

test('userHasActiveProcess ignores the excepted interest and other users', function () {
    $interest = ($this->makeInterest)();

    expect(Interest::userHasActiveProcess($this->sender->id, $interest->id))->toBeFalse()
        ->and(Interest::userHasActiveProcess($this->sender->id, $interest->id + 1))->toBeTrue()
        ->and(Interest::userHasActiveProcess(User::factory()->create()->id))->toBeFalse();
});

test('an interest can only have one chat room', function () {
    $interest = ($this->makeInterest)();
    ChatRoom::create(['interest_id' => $interest->id, 'status' => 'locked']);

    expect(fn () => ChatRoom::create(['interest_id' => $interest->id, 'status' => 'locked']))
        ->toThrow(UniqueConstraintViolationException::class);
});

test('statuses outside the agreed enum are rejected by the database', function (string $status) {
    expect(fn () => ($this->makeInterest)(['status' => $status]))->toThrow(QueryException::class);
})->with(['PENDING', 'REJECTED']);

test('ended_by becomes null when the user is deleted', function () {
    $user = User::factory()->create();
    $interest = ($this->makeInterest)(['status' => 'BERHENTI', 'ended_by' => $user->id]);

    $user->delete();

    expect($interest->refresh()->ended_by)->toBeNull();
});
