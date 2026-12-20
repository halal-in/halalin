<?php

use App\Actions\Taaruf\GetSentInterests;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->freezeSecond();
    $this->sender = User::factory()->candidate()->male()->create();

    $this->sent = function (array $attributes = [], ?User $sender = null): Interest {
        $receiver = User::factory()->candidate()->female()->create();
        $guardian = User::factory()->guardian()->create();
        Guardian::create(['user_id' => $guardian->id, 'ward_user_id' => $receiver->id]);

        return Interest::forceCreate([
            'sender_id' => ($sender ?? $this->sender)->id,
            'receiver_id' => $receiver->id,
            'status' => Interest::STATUS_JEDA,
            'current_stage' => 1,
            'sender_approved_at' => now(),
            'response_expires_at' => now()->addDays(3),
            ...$attributes,
        ]);
    };
    $this->ids = fn () => array_column(app(GetSentInterests::class)->execute($this->sender), 'id');
});

test('lists only active interests sent by the user', function () {
    $mine = ($this->sent)();
    ($this->sent)([], User::factory()->candidate()->male()->create());
    Interest::create([
        'sender_id' => User::factory()->candidate()->female()->create()->id,
        'receiver_id' => $this->sender->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
    ]);
    foreach ([Interest::END_DECLINED, Interest::END_CANCELLED, Interest::END_TERMINATED, Interest::END_EXPIRED] as $endType) {
        ($this->sent)(['status' => Interest::STATUS_BERHENTI, 'end_type' => $endType]);
    }

    $cards = app(GetSentInterests::class)->execute($this->sender);

    expect(array_column($cards, 'id'))->toBe([$mine->id])
        ->and($cards[0]['viewerRole'])->toBe('sender')
        ->and(array_is_list($cards))->toBeTrue();
});

test('records overdue sent interests as expired and leaves them out', function () {
    $overdue = ($this->sent)(['response_expires_at' => now()->subSecond()]);
    $active = ($this->sent)();

    expect(($this->ids)())->toBe([$active->id]);

    $overdue->refresh();
    expect($overdue->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($overdue->end_type)->toBe(Interest::END_EXPIRED)
        ->and($overdue->ended_at)->not->toBeNull();
});

test('keeps accepted, paused, and continuing sent interests', function () {
    $accepted = ($this->sent)(['receiver_approved_at' => now()]);
    $paused = ($this->sent)(['receiver_approved_at' => now(), 'current_stage' => 2]);
    $lanjut = ($this->sent)(['receiver_approved_at' => now(), 'status' => Interest::STATUS_LANJUT, 'current_stage' => 3]);

    expect(($this->ids)())->toEqualCanonicalizing([$accepted->id, $paused->id, $lanjut->id]);
});

test('orders sent interests newest first', function () {
    $older = ($this->sent)(['created_at' => now()->subDays(3)]);
    $newer = ($this->sent)(['created_at' => now()->subDay()]);

    expect(($this->ids)())->toBe([$newer->id, $older->id]);
});

test('loads sent interest relations without N+1 queries', function () {
    $countQueries = function (): array {
        DB::flushQueryLog();
        DB::enableQueryLog();
        app(GetSentInterests::class)->execute(User::findOrFail($this->sender->id));
        $queries = array_column(DB::getQueryLog(), 'query');
        DB::disableQueryLog();

        $relationQueries = array_filter($queries, fn (string $sql): bool => preg_match('/from\s+"?(users|guardians)"?/i', $sql) === 1);

        return [count($queries), count($relationQueries)];
    };

    ($this->sent)();
    [$totalForOne, $relationsForOne] = $countQueries();

    foreach (range(1, 4) as $i) {
        ($this->sent)();
    }
    [$totalForFive, $relationsForFive] = $countQueries();

    expect($relationsForFive)->toBe($relationsForOne);
    expect($totalForFive - $totalForOne)->toBe(4);
});
