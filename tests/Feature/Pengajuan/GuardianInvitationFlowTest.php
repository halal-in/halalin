<?php

use App\Models\GuardianInvitation;
use App\Models\PendampingAssociation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);

    $this->candidate = User::factory()->candidate()->male()->create([
        'name' => 'Akh Bilal',
        'email' => 'bilal@example.com',
        'date_of_birth' => '1998-05-10',
    ]);
    $this->guardianOne = User::factory()->guardian()->create([
        'name' => 'Bpk. Rahman Hakim',
        'email' => 'rahman.hakim@example.com',
        'date_of_birth' => '1975-02-15',
    ]);
    $this->guardianTwo = User::factory()->guardian()->create([
        'name' => 'Bpk. Rahman Idris',
        'email' => 'rahman.idris@example.com',
        'date_of_birth' => '1978-08-20',
    ]);
});

test('candidate can search guardians by name or email on wali tab', function () {
    $this->actingAs($this->candidate)
        ->get(route('pengajuan.index', ['tab' => 'wali', 'q' => 'Rahman']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('pengajuan/index')
            ->where('role', 'candidate')
            ->where('tab', 'wali')
            ->where('guardianQuery', 'Rahman')
            ->has('guardianSearchResults', 2));
});

test('candidate cannot send direct invitation to another candidate', function () {
    $otherCandidate = User::factory()->candidate()->female()->create();

    $this->actingAs($this->candidate)
        ->post(route('pengajuan.wali.store'), ['guardian_id' => $otherCandidate->id])
        ->assertSessionHasErrors('guardian_id');

    $this->assertDatabaseCount('guardian_invitations', 0);
});

test('candidate can send and cancel direct guardian invitation', function () {
    $this->actingAs($this->candidate)
        ->post(route('pengajuan.wali.store'), ['guardian_id' => $this->guardianOne->id])
        ->assertRedirect(route('pengajuan.index', ['tab' => 'wali']));

    $invitation = GuardianInvitation::query()->sole();
    expect($invitation->candidate_id)->toBe($this->candidate->id)
        ->and($invitation->guardian_id)->toBe($this->guardianOne->id)
        ->and($invitation->status)->toBe(GuardianInvitation::STATUS_PENDING);

    // Duplicate pending invitation is ignored cleanly
    $this->actingAs($this->candidate)
        ->post(route('pengajuan.wali.store'), ['guardian_id' => $this->guardianOne->id])
        ->assertRedirect(route('pengajuan.index', ['tab' => 'wali']));
    $this->assertDatabaseCount('guardian_invitations', 1);

    // Cancel removes the pending invitation
    $this->actingAs($this->candidate)
        ->delete(route('pengajuan.wali.cancel', $invitation))
        ->assertRedirect(route('pengajuan.index', ['tab' => 'wali']));
    $this->assertDatabaseCount('guardian_invitations', 0);
});

test('guardian sees incoming invitations and accepting links accounts and declines others', function () {
    $first = GuardianInvitation::create([
        'candidate_id' => $this->candidate->id,
        'guardian_id' => $this->guardianOne->id,
        'status' => GuardianInvitation::STATUS_PENDING,
        'message' => 'Akh Bilal meminta Anda menjadi wali pendamping dalam proses ta\'arufnya.',
    ]);
    $second = GuardianInvitation::create([
        'candidate_id' => $this->candidate->id,
        'guardian_id' => $this->guardianTwo->id,
        'status' => GuardianInvitation::STATUS_PENDING,
    ]);

    $this->actingAs($this->guardianOne)
        ->get(route('pengajuan.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('role', 'guardian')
            ->has('incomingGuardianInvitations', 1)
            ->where('incomingGuardianInvitations.0.candidateName', 'Akh Bilal')
            ->where('incomingGuardianInvitations.0.status', 'pending'));

    // Another guardian cannot accept someone else's invitation
    $this->actingAs($this->guardianTwo)
        ->post(route('pengajuan.wali.accept', $first))
        ->assertForbidden();

    // Target guardian accepts
    $this->actingAs($this->guardianOne)
        ->post(route('pengajuan.wali.accept', $first))
        ->assertRedirect(route('pengajuan.index'));

    expect($first->refresh()->status)->toBe(GuardianInvitation::STATUS_ACCEPTED)
        ->and($second->refresh()->status)->toBe(GuardianInvitation::STATUS_DECLINED);

    $association = PendampingAssociation::query()->sole();
    expect($association->participant_id)->toBe($this->candidate->id)
        ->and($association->pendamping_id)->toBe($this->guardianOne->id);
});

test('guardian can decline an incoming invitation', function () {
    $invitation = GuardianInvitation::create([
        'candidate_id' => $this->candidate->id,
        'guardian_id' => $this->guardianOne->id,
        'status' => GuardianInvitation::STATUS_PENDING,
    ]);

    $this->actingAs($this->guardianOne)
        ->post(route('pengajuan.wali.decline', $invitation))
        ->assertRedirect(route('pengajuan.index'));

    expect($invitation->refresh()->status)->toBe(GuardianInvitation::STATUS_DECLINED);
    $this->assertDatabaseCount('pendamping_associations', 0);
});
