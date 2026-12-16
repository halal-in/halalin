<?php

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
    $this->interest = Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'sender_approved_at' => now(),
        'message' => 'Bismillah.',
        'response_expires_at' => now()->addDays(config('taaruf.response_deadline_days')),
    ])->refresh();

    $this->cancel = fn (array $data = [], ?User $actor = null, ?Interest $interest = null) => $this
        ->actingAs($actor ?? $this->sender)
        ->post(route('pengajuan.cancel', $interest ?? $this->interest), $data);

    $this->snapshot = fn () => Interest::findOrFail($this->interest->id)->getAttributes();
});

describe('cancel', function () {
    test('ends the interest as cancelled and unlocks the sender', function (?string $reason) {
        ($this->cancel)(['end_reason' => $reason])
            ->assertRedirect(route('pengajuan.index', ['tab' => 'terkirim']))
            ->assertInertiaFlash('toast.type', 'success');

        $interest = $this->interest->refresh();
        expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
            ->and($interest->end_type)->toBe(Interest::END_CANCELLED)
            ->and($interest->end_reason)->toBe($reason)
            ->and($interest->ended_by)->toBe($this->sender->id)
            ->and($interest->ended_at->equalTo(now()))->toBeTrue()
            ->and(Interest::userHasActiveProcess($this->sender->id))->toBeFalse();
    })->with([
        'dengan alasan' => 'Mohon maaf, saya batalkan karena ada pertimbangan keluarga.',
        'tanpa alasan' => null,
    ]);

    test('rejects a reason with contact info or over 500 characters', function (string $reason) {
        $before = ($this->snapshot)();

        ($this->cancel)(['end_reason' => $reason])->assertSessionHasErrors('end_reason');

        expect(($this->snapshot)())->toEqual($before);
    })->with([
        'email' => 'Silakan kirim ke rizky@gmail.com',
        'nomor' => 'Hubungi 0812-3456-7890',
        'wa.me' => 'wa.me/6281234567890',
        'lebih dari 500' => str_repeat('a', 501),
    ]);

    test('accepts a reason of exactly 500 characters', function () {
        ($this->cancel)(['end_reason' => str_repeat('a', 500)])->assertSessionHasNoErrors();
    });

    test('is forbidden for anyone but the sender', function (string $actor) {
        $user = match ($actor) {
            'penerima' => $this->receiver,
            'calon lain' => User::factory()->candidate()->create(),
            'wali pengirim' => tap(User::factory()->guardian()->create(), fn (User $guardian) => Guardian::create([
                'user_id' => $guardian->id,
                'ward_user_id' => $this->sender->id,
            ])),
        };
        $before = ($this->snapshot)();

        ($this->cancel)([], $user)->assertForbidden();

        expect(($this->snapshot)())->toEqual($before);
    })->with(['penerima', 'calon lain', 'wali pengirim']);

    test('is forbidden once no longer awaiting response', function (array $attributes) {
        $this->interest->update($attributes);
        $before = ($this->snapshot)();

        ($this->cancel)()->assertForbidden();

        expect(($this->snapshot)())->toEqual($before);
    })->with([
        'diterima' => [['receiver_approved_at' => '2026-01-01 00:00:00']],
        'ditolak' => [['status' => 'BERHENTI', 'end_type' => 'declined']],
        'dibatalkan' => [['status' => 'BERHENTI', 'end_type' => 'cancelled']],
        'taaruf lanjut' => [['status' => 'LANJUT', 'current_stage' => 3]],
    ]);

    test('redirects guests to login', function () {
        $this->post(route('pengajuan.cancel', $this->interest))->assertRedirect(route('login'));

        expect($this->interest->refresh()->status)->toBe(Interest::STATUS_JEDA);
    });
});
