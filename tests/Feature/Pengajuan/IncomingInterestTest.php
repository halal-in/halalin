<?php

use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);
    $this->freezeSecond();

    $this->sender = User::factory()->candidate()->male()->create();
    $this->receiver = User::factory()->candidate()->female()->create();
    $this->makeInterest = fn (array $attributes = []) => Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'sender_approved_at' => now(),
        'message' => 'Bismillah.',
        'response_expires_at' => now()->addDays(config('taaruf.response_deadline_days')),
        ...$attributes,
    ])->refresh();
    $this->interest = ($this->makeInterest)();

    $this->accept = fn (?User $actor = null, ?Interest $interest = null) => $this
        ->actingAs($actor ?? $this->receiver)
        ->post(route('pengajuan.accept', $interest ?? $this->interest));
    $this->decline = fn (array $data = [], ?User $actor = null, ?Interest $interest = null) => $this
        ->actingAs($actor ?? $this->receiver)
        ->post(route('pengajuan.decline', $interest ?? $this->interest), $data);

    // Proses aktif lain milik user: sebagai pengirim yang sedang menunggu.
    $this->giveActiveProcess = fn (User $user) => Interest::create([
        'sender_id' => $user->id,
        'receiver_id' => User::factory()->candidate()->create()->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'response_expires_at' => now()->addDays(3),
    ]);
    $this->snapshot = fn () => Interest::findOrFail($this->interest->id)->getAttributes();
});

describe('accept', function () {
    test('records the receiver approval and waits for the guardians', function () {
        ($this->accept)()
            ->assertRedirect(route('pengajuan.show', $this->interest))
            ->assertInertiaFlash('toast.type', 'success');

        $interest = $this->interest->refresh();
        expect($interest->receiver_approved_at->equalTo(now()))->toBeTrue()
            ->and($interest->status)->toBe(Interest::STATUS_JEDA)
            ->and($interest->current_stage)->toBe(1)
            ->and($interest->end_type)->toBeNull()
            ->and(ChatRoom::count())->toBe(0);
    });

    test('activates with a locked room when both guardians already approved', function () {
        $this->interest->update([
            'sender_guardian_approved_at' => now(),
            'receiver_guardian_approved_at' => now(),
        ]);

        ($this->accept)()->assertRedirect(route('pengajuan.show', $this->interest));

        $interest = $this->interest->refresh();
        expect($interest->status)->toBe(Interest::STATUS_LANJUT)
            ->and($interest->current_stage)->toBe(2)
            ->and(ChatRoom::where('interest_id', $interest->id)->count())->toBe(1)
            ->and(ChatRoom::where('interest_id', $interest->id)->sole()->status)->toBe('locked');
    });

    test('leaves the receiver\'s other incoming interests untouched', function () {
        $otherSender = User::factory()->candidate()->male()->create();
        $other = ($this->makeInterest)(['sender_id' => $otherSender->id]);
        $before = $other->getAttributes();

        ($this->accept)()->assertRedirect();

        expect(Interest::findOrFail($other->id)->getAttributes())->toEqual($before)
            ->and(Interest::userHasActiveProcess($this->receiver->id, $other->id))->toBeTrue();
    });

    test('a second accept is forbidden', function () {
        ($this->accept)()->assertRedirect();
        $approvedAt = $this->interest->refresh()->receiver_approved_at;

        $this->travel(1)->minutes();
        ($this->accept)()->assertForbidden();

        expect($this->interest->refresh()->receiver_approved_at->equalTo($approvedAt))->toBeTrue();
    });

    test('is forbidden for anyone but the receiver', function (string $actor) {
        $user = match ($actor) {
            'pengirim' => $this->sender,
            'calon lain' => User::factory()->candidate()->create(),
            'wali penerima' => tap(User::factory()->guardian()->create(), fn (User $guardian) => Guardian::create([
                'user_id' => $guardian->id,
                'ward_user_id' => $this->receiver->id,
            ])),
        };
        $before = ($this->snapshot)();

        ($this->accept)($user)->assertForbidden();

        expect(($this->snapshot)())->toEqual($before);
    })->with(['pengirim', 'calon lain', 'wali penerima']);

    test('redirects guests to login', function () {
        $this->post(route('pengajuan.accept', $this->interest))->assertRedirect(route('login'));

        expect($this->interest->refresh()->receiver_approved_at)->toBeNull();
    });

    test('is forbidden once the interest is no longer awaiting a response', function (array $attributes) {
        $this->interest->update($attributes);
        $before = ($this->snapshot)();

        ($this->accept)()->assertForbidden();

        expect(($this->snapshot)())->toEqual($before);
    })->with([
        'diterima' => [['receiver_approved_at' => '2026-01-01 00:00:00']],
        'ditolak' => [['status' => 'BERHENTI', 'end_type' => 'declined']],
        'dibatalkan' => [['status' => 'BERHENTI', 'end_type' => 'cancelled']],
        'dijeda wali' => [['current_stage' => 2]],
    ]);

    test('is rejected while either side has another active process', function (string $side, string $message) {
        ($this->giveActiveProcess)($this->{$side});
        $before = ($this->snapshot)();

        ($this->accept)()->assertSessionHasErrors(['interest' => $message]);

        expect(($this->snapshot)())->toEqual($before)
            ->and(ChatRoom::count())->toBe(0);
    })->with([
        ['receiver', 'Kamu sedang menjalani proses ta\'aruf lain.'],
        ['sender', 'Pengirim sedang menjalani proses ta\'aruf lain.'],
    ]);

    test('is rejected when the receiver already accepted another interest', function () {
        ($this->makeInterest)([
            'sender_id' => User::factory()->candidate()->male()->create()->id,
            'receiver_approved_at' => now(),
        ]);

        ($this->accept)()->assertSessionHasErrors(['interest' => 'Kamu sedang menjalani proses ta\'aruf lain.']);

        expect($this->interest->refresh()->receiver_approved_at)->toBeNull();
    });

    test('is rejected when either side is sanctioned', function (string $side, string $sanction) {
        $this->{$side}->update($sanction === 'ban' ? ['is_blocked' => true] : ['suspended_until' => now()->addDay()]);
        $before = ($this->snapshot)();

        $response = ($this->accept)();
        if ($side === 'receiver') {
            $response->assertRedirect(route('login'));
            $this->assertGuest();
        } else {
            $response->assertSessionHasErrors(['interest' => 'Pengajuan ini tidak dapat diproses.']);
        }

        expect(($this->snapshot)())->toEqual($before);
    })->with(['sender', 'receiver'])->with(['ban', 'suspension']);
});

describe('decline', function () {
    test('ends the interest as declined', function (?string $reason) {
        ($this->decline)(['end_reason' => $reason])
            ->assertRedirect(route('pengajuan.index', ['tab' => 'masuk']))
            ->assertInertiaFlash('toast.type', 'success');

        $interest = $this->interest->refresh();
        expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
            ->and($interest->end_type)->toBe(Interest::END_DECLINED)
            ->and($interest->end_reason)->toBe($reason)
            ->and($interest->ended_by)->toBe($this->receiver->id)
            ->and($interest->ended_at->equalTo(now()))->toBeTrue()
            ->and($interest->receiver_approved_at)->toBeNull();
    })->with([
        'dengan alasan' => 'Mohon maaf, belum ada kecocokan visi.',
        'tanpa alasan' => null,
    ]);

    test('is allowed while either side has another active process', function (string $side) {
        ($this->giveActiveProcess)($this->{$side});

        ($this->decline)()->assertRedirect(route('pengajuan.index', ['tab' => 'masuk']));

        expect($this->interest->refresh()->end_type)->toBe(Interest::END_DECLINED);
    })->with(['sender', 'receiver']);

    test('rejects a reason with contact info or over 500 characters', function (string $reason) {
        $before = ($this->snapshot)();

        ($this->decline)(['end_reason' => $reason])->assertSessionHasErrors('end_reason');

        expect(($this->snapshot)())->toEqual($before);
    })->with([
        'email' => 'Silakan kirim ke nabila@gmail.com',
        'nomor' => 'Hubungi 0812-3456-7890',
        'wa.me' => 'wa.me/6281234567890',
        'lebih dari 500' => str_repeat('a', 501),
    ]);

    test('names the field alasan in the contact info error', function () {
        ($this->decline)(['end_reason' => 'wa.me/6281234567890'])->assertSessionHasErrors([
            'end_reason' => 'Demi menjaga adab ta\'aruf, alasan tidak boleh memuat email, nomor telepon, atau tautan kontak.',
        ]);
    });

    test('accepts a reason of exactly 500 characters', function () {
        ($this->decline)(['end_reason' => str_repeat('a', 500)])->assertSessionHasNoErrors();
    });

    test('is forbidden for anyone but the receiver', function () {
        ($this->decline)([], $this->sender)->assertForbidden();
        ($this->decline)([], User::factory()->candidate()->create())->assertForbidden();

        expect($this->interest->refresh()->status)->toBe(Interest::STATUS_JEDA);
    });

    test('is forbidden once already answered', function () {
        ($this->decline)()->assertRedirect();
        ($this->decline)()->assertForbidden();

        expect($this->interest->refresh()->end_type)->toBe(Interest::END_DECLINED);
    });
});

test('answering an overdue interest is forbidden and recorded as expired', function (string $action) {
    $this->interest->update(['response_expires_at' => now()->subSecond()]);

    $response = match ($action) {
        'accept' => ($this->accept)(),
        'decline' => ($this->decline)(['end_reason' => 'Terlambat.']),
    };
    $response->assertForbidden();

    $interest = $this->interest->refresh();
    expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($interest->end_type)->toBe(Interest::END_EXPIRED)
        ->and($interest->ended_at)->not->toBeNull()
        ->and($interest->ended_by)->toBeNull()
        ->and($interest->end_reason)->toBeNull()
        ->and($interest->receiver_approved_at)->toBeNull();
})->with(['accept', 'decline']);
