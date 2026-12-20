<?php

use App\Actions\Taaruf\GetIncomingInterests;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->freezeSecond();
    $this->receiver = User::factory()->candidate()->female()->create();

    $this->incoming = function (array $attributes = [], ?User $receiver = null): Interest {
        $sender = User::factory()->candidate()->male()->create();
        $guardian = User::factory()->guardian()->create();
        Guardian::create(['user_id' => $guardian->id, 'ward_user_id' => $sender->id]);

        return Interest::forceCreate([
            'sender_id' => $sender->id,
            'receiver_id' => ($receiver ?? $this->receiver)->id,
            'status' => Interest::STATUS_JEDA,
            'current_stage' => 1,
            'sender_approved_at' => now(),
            'response_expires_at' => now()->addDays(3),
            ...$attributes,
        ]);
    };
    $this->ids = fn () => array_column(app(GetIncomingInterests::class)->execute($this->receiver), 'id');
});

test('lists only active interests received by the user', function () {
    $mine = ($this->incoming)();
    ($this->incoming)([], User::factory()->candidate()->female()->create());
    Interest::create([
        'sender_id' => $this->receiver->id,
        'receiver_id' => User::factory()->candidate()->male()->create()->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
    ]);
    foreach ([Interest::END_DECLINED, Interest::END_CANCELLED, Interest::END_TERMINATED, Interest::END_EXPIRED] as $endType) {
        ($this->incoming)(['status' => Interest::STATUS_BERHENTI, 'end_type' => $endType]);
    }

    $cards = app(GetIncomingInterests::class)->execute($this->receiver);

    expect(array_column($cards, 'id'))->toBe([$mine->id])
        ->and($cards[0]['viewerRole'])->toBe('receiver')
        ->and(array_is_list($cards))->toBeTrue();
});

test('records overdue interests as expired and leaves them out', function () {
    $overdue = ($this->incoming)(['response_expires_at' => now()->subSecond()]);
    $active = ($this->incoming)();

    expect(($this->ids)())->toBe([$active->id]);

    $overdue->refresh();
    expect($overdue->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($overdue->end_type)->toBe(Interest::END_EXPIRED)
        ->and($overdue->ended_at)->not->toBeNull();
});

test('keeps accepted, paused, and continuing interests', function () {
    $accepted = ($this->incoming)(['receiver_approved_at' => now()]);
    $paused = ($this->incoming)(['receiver_approved_at' => now(), 'current_stage' => 2]);
    $lanjut = ($this->incoming)(['receiver_approved_at' => now(), 'status' => Interest::STATUS_LANJUT, 'current_stage' => 3]);

    expect(($this->ids)())->toEqualCanonicalizing([$accepted->id, $paused->id, $lanjut->id]);
});

test('orders awaiting interests first, then newest first', function () {
    $oldAwaiting = ($this->incoming)(['created_at' => now()->subDays(3)]);
    $newAccepted = ($this->incoming)(['receiver_approved_at' => now(), 'created_at' => now()->subDay()]);
    $newAwaiting = ($this->incoming)(['created_at' => now()->subDays(2)]);
    $oldAccepted = ($this->incoming)(['receiver_approved_at' => now(), 'created_at' => now()->subDays(5)]);

    expect(($this->ids)())->toBe([$newAwaiting->id, $oldAwaiting->id, $newAccepted->id, $oldAccepted->id]);
});

test('loads relations without N+1 queries', function () {
    $countQueries = function (): array {
        DB::flushQueryLog();
        DB::enableQueryLog();
        app(GetIncomingInterests::class)->execute(User::findOrFail($this->receiver->id));
        $queries = array_column(DB::getQueryLog(), 'query');
        DB::disableQueryLog();

        $relationQueries = array_filter($queries, fn (string $sql): bool => preg_match('/from\s+"?(users|guardians)"?/i', $sql) === 1);

        return [count($queries), count($relationQueries)];
    };

    ($this->incoming)();
    [$totalForOne, $relationsForOne] = $countQueries();

    foreach (range(1, 4) as $i) {
        ($this->incoming)();
    }
    [$totalForFive, $relationsForFive] = $countQueries();

    // Relasi kartu dimuat sekaligus: jumlahnya tetap berapa pun banyaknya pengajuan.
    expect($relationsForFive)->toBe($relationsForOne);

    // Satu-satunya query per kartu adalah cek `isLocked` di PresentInterestCard
    // (file beku, dilaporkan). Test ini gagal jika ada query per kartu yang baru.
    expect($totalForFive - $totalForOne)->toBe(4);
});

test('hides unanswered interests from a blocked sender without touching them', function (array $attributes, bool $blocked, bool $visible) {
    $interest = ($this->incoming)($attributes);
    $interest->sender->update(['is_blocked' => $blocked]);
    $before = Interest::findOrFail($interest->id)->getAttributes();

    expect(in_array($interest->id, ($this->ids)(), true))->toBe($visible)
        ->and(Interest::findOrFail($interest->id)->getAttributes())->toEqual($before);
})->with([
    'diblokir, menunggu jawaban' => [[], true, false],
    'diblokir, sudah diterima' => [['receiver_approved_at' => now()], true, true],
    'tidak diblokir, menunggu jawaban' => [[], false, true],
]);

test('a pending proposal becomes visible again after a sender suspension expires', function () {
    $interest = ($this->incoming)([]);
    $interest->sender->update(['suspended_until' => now()->addMinute()]);
    expect(($this->ids)())->not->toContain($interest->id);
    $this->travel(2)->minutes();
    expect(($this->ids)())->toContain($interest->id);
});
