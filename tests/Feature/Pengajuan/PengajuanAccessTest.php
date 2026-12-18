<?php

use App\Models\Guardian;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

dataset('endpoints', [
    'index' => ['get', 'index'],
    'create' => ['get', 'create'],
    'show' => ['get', 'show'],
    'store' => ['post', 'store'],
    'accept' => ['post', 'accept'],
    'decline' => ['post', 'decline'],
    'cancel' => ['post', 'cancel'],
]);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);

    $this->sender = User::factory()->candidate()->male()->create();
    $this->receiver = User::factory()->candidate()->female()->create();
    $this->interest = Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'sender_approved_at' => now(),
        'response_expires_at' => now()->addDays(config('taaruf.response_deadline_days')),
    ]);
    $this->urlFor = fn (string $name) => match ($name) {
        'index', 'store' => route("pengajuan.{$name}"),
        'create' => route('pengajuan.create', $this->receiver),
        default => route("pengajuan.{$name}", $this->interest),
    };
});

test('guests are redirected to login', function (string $method, string $name) {
    $this->{$method}(($this->urlFor)($name))->assertRedirect(route('login'));
})->with('endpoints');

test('guardians can access pengajuan index as their inbox', function () {
    $guardian = User::factory()->guardian()->create();
    Guardian::create(['user_id' => $guardian->id, 'ward_user_id' => $this->receiver->id]);

    $this->actingAs($guardian)->get(route('pengajuan.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('pengajuan/index')
            ->where('role', 'guardian')
            ->has('incomingGuardianInvitations', 0));
});

test('guardians are forbidden on candidate taaruf endpoints even for their own ward', function (string $method, string $name) {
    $guardian = User::factory()->guardian()->create();
    Guardian::create(['user_id' => $guardian->id, 'ward_user_id' => $this->receiver->id]);

    $this->actingAs($guardian)->{$method}(($this->urlFor)($name))->assertForbidden();
})->with([
    ['get', 'create'],
    ['get', 'show'],
    ['post', 'store'],
    ['post', 'accept'],
    ['post', 'decline'],
    ['post', 'cancel'],
]);

test('other candidates are forbidden', function (string $method, string $name) {
    $other = User::factory()->candidate()->create();

    $this->actingAs($other)->{$method}(($this->urlFor)($name))->assertForbidden();
})->with([
    ['get', 'show'],
    ['post', 'accept'],
    ['post', 'decline'],
    ['post', 'cancel'],
]);

test('both candidates can view the interest in their own mode', function () {
    $this->actingAs($this->sender)->get(($this->urlFor)('show'))
        ->assertOk()->assertInertia(fn ($page) => $page->component('pengajuan/show')->where('mode', 'sent'));

    $this->actingAs($this->receiver)->get(($this->urlFor)('show'))
        ->assertOk()->assertInertia(fn ($page) => $page->component('pengajuan/show')->where('mode', 'incoming'));
});

test('only the receiver can respond and only the sender can cancel', function (string $name, string $allowed, string $denied) {
    $this->actingAs($this->{$denied})->post(($this->urlFor)($name))->assertForbidden();
    $this->actingAs($this->{$allowed})->post(($this->urlFor)($name))
        ->assertRedirect(route('pengajuan.index', ['tab' => 'terkirim']));
})->with([
    ['cancel', 'sender', 'receiver'],
]);

test('only the receiver can accept or decline', function (string $name, string $redirect) {
    $this->actingAs($this->sender)->post(($this->urlFor)($name))->assertForbidden();
    $this->actingAs($this->receiver)->post(($this->urlFor)($name))->assertRedirect($redirect === 'show'
        ? route('pengajuan.show', $this->interest)
        : route('pengajuan.index', ['tab' => 'masuk']));
})->with([
    ['accept', 'show'],
    ['decline', 'index'],
]);

test('an expired interest can no longer be answered', function (string $name) {
    $this->interest->update(['response_expires_at' => now()->subSecond()]);

    $this->actingAs($this->receiver)->post(($this->urlFor)($name))->assertForbidden();
})->with(['accept', 'decline']);

test('an answered interest can no longer be answered or cancelled', function (string $name, string $actor) {
    $this->interest->update(['receiver_approved_at' => now()]);

    $this->actingAs($this->{$actor})->post(($this->urlFor)($name))->assertForbidden();
})->with([
    ['accept', 'receiver'],
    ['decline', 'receiver'],
    ['cancel', 'sender'],
]);

test('ordinary verification alone cannot open test confirmation or send a proposal', function () {
    $user = User::factory()->candidate()->create(['is_verified' => true]);
    $this->actingAs($user)->post(route('pengajuan.store'), ['receiver_id' => $this->receiver->id])->assertForbidden();
    $this->get(($this->urlFor)('create'))->assertForbidden();
});

test('blocked senders are signed out before confirmation or sending', function () {
    $user = User::factory()->candidate()->create(['is_blocked' => true]);
    $this->actingAs($user)->post(route('pengajuan.store'))->assertRedirect(route('login'));
    $this->actingAs($user)->get(($this->urlFor)('create'))->assertRedirect(route('login'));
});

test('cancelling an overdue interest is forbidden and recorded as expired', function () {
    $this->interest->update(['response_expires_at' => now()->subSecond()]);

    $this->actingAs($this->sender)->post(($this->urlFor)('cancel'), ['end_reason' => 'Batal.'])->assertForbidden();

    $interest = $this->interest->refresh();
    expect($interest->status)->toBe(Interest::STATUS_BERHENTI)
        ->and($interest->end_type)->toBe(Interest::END_EXPIRED)
        ->and($interest->ended_at)->not->toBeNull()
        ->and($interest->ended_by)->toBeNull()
        ->and($interest->end_reason)->toBeNull();
});

test('the cancel policy itself rejects an overdue interest', function () {
    expect($this->sender->can('cancel', $this->interest))->toBeTrue();

    $this->interest->response_expires_at = now()->subSecond();

    expect($this->sender->can('cancel', $this->interest))->toBeFalse();
});
