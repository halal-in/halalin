<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->participant = User::factory()->create();
    $this->pendamping = User::factory()->create([
        'role_id' => Role::query()->where('name', 'guardian')->sole()->getKey(),
    ]);
    $this->invitation = [
        'recipient_email_fingerprint' => str_repeat('a', 64),
        'credential_digest' => str_repeat('b', 64),
        'created_at' => '2026-12-01 10:00:00',
        'expires_at' => '2026-12-08 10:00:00',
    ];
    $this->assignment = [
        'pendamping_id' => $this->pendamping->getKey(),
        'accepted_at' => '2026-12-01 12:00:00',
    ];
});

test('fresh storage permits an invitation and an accepted assignment to coexist', function () {
    $this->assertDatabaseCount('pendamping_invitations', 0);
    $this->assertDatabaseCount('pendamping_associations', 0);

    $invite = $this->participant->pendampingInvitation()->create($this->invitation)->refresh();
    $assignment = $this->participant->pendampingAssociation()->create($this->assignment)->refresh();

    expect($invite->participant->is($this->participant))->toBeTrue()
        ->and($invite->credential_digest)->toBe($this->invitation['credential_digest'])
        ->and($invite->recipient_email_fingerprint)->toBe($this->invitation['recipient_email_fingerprint'])
        ->and($invite->created_at)->toBeInstanceOf(CarbonImmutable::class)
        ->and($invite->expires_at->toDateTimeString())->toBe($this->invitation['expires_at'])
        ->and($assignment->participant->is($this->participant))->toBeTrue()
        ->and($assignment->pendamping->is($this->pendamping))->toBeTrue()
        ->and($assignment->accepted_at->toDateTimeString())->toBe($this->assignment['accepted_at'])
        ->and($this->pendamping->pendampingAssignments()->sole()->is($assignment))->toBeTrue()
        ->and(Schema::hasIndex('pendamping_associations', ['pendamping_id']))->toBeTrue();
});

test('invitation ownership and credential digests are unique', function () {
    $anotherParticipant = User::factory()->create();
    $this->participant->pendampingInvitation()->create($this->invitation);
    $replacement = [...$this->invitation, 'credential_digest' => str_repeat('c', 64)];

    expect(fn () => $this->participant->pendampingInvitation()->create($replacement))
        ->toThrow(UniqueConstraintViolationException::class)
        ->and(fn () => $anotherParticipant->pendampingInvitation()->create($this->invitation))
        ->toThrow(UniqueConstraintViolationException::class);

    $anotherParticipant->pendampingInvitation()->create($replacement);
    $this->assertDatabaseCount('pendamping_invitations', 2);
});

test('assignments are unique per participant and a later assignment gets a new identity', function () {
    $anotherParticipant = User::factory()->create();
    $original = $this->participant->pendampingAssociation()->create($this->assignment);
    $anotherParticipant->pendampingAssociation()->create($this->assignment);

    expect(fn () => $this->participant->pendampingAssociation()->create($this->assignment))
        ->toThrow(UniqueConstraintViolationException::class);

    $original->delete();
    $later = $this->participant->pendampingAssociation()->create($this->assignment);

    expect($later->getKey())->not->toBe($original->getKey())
        ->and($this->pendamping->pendampingAssignments()->count())->toBe(2);
});

test('pendamping storage requires existing accounts for every reference', function () {
    $missingUser = 321654;

    expect(fn () => DB::table('pendamping_invitations')->insert([...$this->invitation, 'participant_id' => $missingUser]))
        ->toThrow(QueryException::class, 'FOREIGN KEY constraint failed')
        ->and(fn () => DB::table('pendamping_associations')->insert([...$this->assignment, 'participant_id' => $missingUser]))
        ->toThrow(QueryException::class, 'FOREIGN KEY constraint failed')
        ->and(fn () => $this->participant->pendampingAssociation()->create([...$this->assignment, 'pendamping_id' => $missingUser]))
        ->toThrow(QueryException::class, 'FOREIGN KEY constraint failed');
});

test('account deletion cleans up its invitation and requires an explicit end to a current assignment', function () {
    $unassigned = User::factory()->create();
    $unassignedInvite = $unassigned->pendampingInvitation()->create($this->invitation);
    $invite = $this->participant->pendampingInvitation()->create([
        ...$this->invitation,
        'credential_digest' => str_repeat('c', 64),
    ]);
    $assignment = $this->participant->pendampingAssociation()->create($this->assignment);

    $unassigned->delete();
    $this->assertModelMissing($unassignedInvite);

    expect(fn () => $this->participant->delete())->toThrow(QueryException::class, 'FOREIGN KEY constraint failed')
        ->and(fn () => $this->pendamping->delete())->toThrow(QueryException::class, 'FOREIGN KEY constraint failed');
    $this->assertModelExists($this->participant);
    $this->assertModelExists($this->pendamping);
    $this->assertModelExists($invite);
    $this->assertModelExists($assignment);
});

test('pendamping credentials and assignments stay out of shared inertia props', function () {
    $invite = $this->participant->pendampingInvitation()->create($this->invitation);
    $this->participant->pendampingAssociation()->create($this->assignment);

    expect($invite->toArray())->not->toHaveKey('recipient_email_fingerprint')
        ->and($invite->toArray())->not->toHaveKey('credential_digest');

    $this->actingAs($this->participant->load(['pendampingInvitation', 'pendampingAssociation']))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.id', $this->participant->getKey())
            ->missing('auth.user.pendamping_invitation')
            ->missing('auth.user.pendamping_association')
            ->missing('pendampingInvitation')
            ->missing('pendampingAssociation'));

    $this->actingAs($this->pendamping->load('pendampingAssignments'))
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('auth.user.id', $this->pendamping->getKey())
            ->missing('auth.user.pendamping_assignments')
            ->missing('pendampingAssignments'));
});
