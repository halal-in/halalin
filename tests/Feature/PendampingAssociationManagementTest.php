<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-01 12:00:00', 'UTC'));
    $this->participant = User::factory()->candidate()->create(['name' => 'Participant', 'is_verified' => false]);
    $this->waliRole = Role::query()->where('name', 'guardian')->sole();
    $this->pendamping = User::factory()->create(['name' => 'Pendamping', 'role_id' => $this->waliRole->id, 'is_verified' => false]);
    $this->assignment = $this->participant->pendampingAssociation()->create([
        'pendamping_id' => $this->pendamping->id,
        'accepted_at' => now()->subDays(30),
    ]);
});

test('eligible participants and pendamping receive the private management shell for their own role', function () {
    $this->withoutVite();

    foreach ([[$this->participant, 'participant'], [$this->pendamping, 'pendamping']] as [$account, $mode]) {
        $response = $this->actingAs($account)->get(route('pendamping.management'))
            ->assertOk()
            ->assertViewHas('page.encryptHistory', true)
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertInertia(fn (Assert $page) => $page
                ->component('pendamping/association-management')
                ->where('mode', $mode)
                ->where('accountContext', (string) $account->id)
                ->missing('association')
                ->missing('assignments')
                ->missing('capacity'));

        expect($response->headers->hasCacheControlDirective('private'))->toBeTrue()
            ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    }
});

test('the management shell requires authentication, email confirmation and ordinary read eligibility', function () {
    $url = route('pendamping.management');
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs(User::factory()->unverified()->create())->get($url)
        ->assertRedirect(route('verification.notice'));
    $this->actingAs(User::factory()->create(['is_blocked' => true]))->get($url)->assertRedirect(route('login'));
    $this->actingAs(User::factory()->create(['date_of_birth' => '2020-01-01']))->get($url)->assertForbidden();
    $otherRole = Role::query()->create(['name' => 'association_test_role']);
    $this->actingAs(User::factory()->create(['role_id' => $otherRole->id]))->get($url)->assertForbidden();
});

test('a stale participant page cannot read a different account association', function () {
    $other = User::factory()->create();
    $this->actingAs($this->participant)
        ->getJson(route('pendamping.association.show'), ['X-Pendamping-Redemption-Account' => (string) $other->id])
        ->assertConflict()
        ->assertJsonPath('code', 'account_context_changed')
        ->assertJsonMissingPath('association');

    $this->getJson(route('pendamping.association.show'), ['X-Pendamping-Redemption-Account' => (string) $this->participant->id])
        ->assertOk()
        ->assertJsonPath('association.assignment_id', $this->assignment->id);
});

test('the participant receives only their own pending association and minimum display information', function () {
    $response = $this->actingAs($this->participant)->getJson(route('pendamping.association.show'))
        ->assertOk()->assertExactJson([
            'association' => [
                'assignment_id' => $this->assignment->id,
                'status' => 'pending_eligibility',
                'accepted_at' => '2026-11-01T12:00:00+00:00',
                'pendamping_name' => $this->pendamping->name,
            ],
        ]);
    expect($response->headers->hasCacheControlDirective('private'))->toBeTrue()
        ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();

    $this->getJson(route('pendamping.association.assignments'))->assertForbidden();
    $this->actingAs(User::factory()->create())->getJson(route('pendamping.association.show'))
        ->assertOk()->assertExactJson(['association' => null]);
});

test('a pendamping sees their own pending participants and capacity from all current assignments', function () {
    $otherPendamping = User::factory()->create(['role_id' => $this->waliRole->id]);
    User::factory()->create()->pendampingAssociation()->create([
        'pendamping_id' => $otherPendamping->id,
        'accepted_at' => now(),
    ]);

    $this->actingAs($this->pendamping)->getJson(route('pendamping.association.assignments'))
        ->assertOk()->assertExactJson([
            'assignments' => [[
                'assignment_id' => $this->assignment->id,
                'status' => 'pending_eligibility',
                'accepted_at' => '2026-11-01T12:00:00+00:00',
                'participant_name' => $this->participant->name,
            ]],
            'capacity' => ['limit' => 3, 'used' => 1, 'available' => 2],
        ]);
    $this->getJson(route('pendamping.association.show'))->assertForbidden();

    config(['pendamping.capacity' => 0]);
    $this->getJson(route('pendamping.association.assignments'))
        ->assertJsonPath('capacity', ['limit' => 0, 'used' => 1, 'available' => 0])
        ->assertJsonCount(1, 'assignments');
});

test('management is authenticated and only a current party can terminate an assignment', function () {
    config(['pendamping.termination_enabled' => true]);
    $url = route('pendamping.association.destroy', $this->assignment->id);
    $this->getJson(route('pendamping.association.show'))->assertUnauthorized();
    $this->getJson(route('pendamping.association.assignments'))->assertUnauthorized();
    $this->deleteJson($url)->assertUnauthorized();

    $other = User::factory()->create();
    $this->actingAs($other)->withHeader('X-Account-Context', (string) $other->id)->deleteJson($url)->assertConflict();
    $this->deleteJson(route('pendamping.association.destroy', $this->assignment->id + 1))
        ->assertConflict()->assertJsonPath('message', 'This assignment is no longer current for this account.');
    $this->assertModelExists($this->assignment);
});

test('live termination is disabled by default for both parties', function () {
    expect(config('pendamping.termination_enabled'))->toBeFalse();
    $url = route('pendamping.association.destroy', $this->assignment->id);
    $this->actingAs($this->participant)->withHeader('X-Account-Context', (string) $this->participant->id)->deleteJson($url)
        ->assertServiceUnavailable()->assertJsonPath('message', 'Association termination is currently unavailable.');
    $this->pendamping->forceFill(['email_verified_at' => null])->save();
    $this->actingAs($this->pendamping)->getJson(route('pendamping.association.assignments'))->assertForbidden();
    $this->withHeader('X-Account-Context', (string) $this->pendamping->id)->deleteJson($url)->assertServiceUnavailable();
    $this->assertModelExists($this->assignment);
});

test('participant termination releases capacity and invalidates the outstanding invitation', function () {
    config(['pendamping.termination_enabled' => true]);
    $unrelated = User::factory()->create()->pendampingAssociation()->create([
        'pendamping_id' => $this->pendamping->id,
        'accepted_at' => now(),
    ]);
    $code = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), ['recipient_email' => $this->pendamping->email, 'method' => 'code'])
        ->assertCreated()->json('code');

    $url = route('pendamping.association.destroy', $this->assignment->id);
    $this->withHeader('X-Account-Context', (string) $this->participant->id)->deleteJson($url)->assertNoContent();
    $this->deleteJson($url)->assertConflict();
    $this->getJson(route('pendamping.association.show'))->assertExactJson(['association' => null]);
    $this->getJson(route('pendamping.invitation.show'))->assertJsonPath('status', 'none');
    $this->assertModelMissing($this->assignment);
    $this->assertModelExists($unrelated);
    $this->actingAs($this->pendamping)->getJson(route('pendamping.association.assignments'))
        ->assertJsonPath('capacity', ['limit' => 3, 'used' => 1, 'available' => 2])
        ->assertJsonPath('assignments.0.assignment_id', $unrelated->id);
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $code])->assertUnprocessable();
});

test('the pendamping can withdraw while the participant retains a replacement invitation', function () {
    config(['pendamping.termination_enabled' => true]);
    $replacement = User::factory()->create(['role_id' => $this->waliRole->id]);
    $code = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), ['recipient_email' => $replacement->email, 'method' => 'code'])
        ->assertCreated()->json('code');
    $invitation = $this->participant->pendampingInvitation()->sole()->getAttributes();

    $this->actingAs($this->pendamping)
        ->withHeader('X-Account-Context', (string) $this->pendamping->id)->deleteJson(route('pendamping.association.destroy', $this->assignment->id))->assertNoContent();
    $this->assertModelMissing($this->assignment);
    expect($this->participant->pendampingInvitation()->sole()->getAttributes())->toBe($invitation);
    $this->getJson(route('pendamping.association.assignments'))
        ->assertExactJson(['assignments' => [], 'capacity' => ['limit' => 3, 'used' => 0, 'available' => 3]]);
    $this->actingAs($replacement)->postJson(route('pendamping.invitation.accept'), ['code' => $code])->assertCreated();
});

test('current parties can relinquish an assignment after email confirmation is lost', function (string $party) {
    config(['pendamping.termination_enabled' => true]);
    $account = $party === 'participant' ? $this->participant : $this->pendamping;
    $account->forceFill(['email_verified_at' => null, 'is_verified' => false])->save();

    $route = $party === 'participant' ? 'show' : 'assignments';
    $entry = $party === 'participant' ? 'association' : 'assignments.0';
    $name = $party === 'participant' ? 'pendamping_name' : 'participant_name';
    $id = $this->actingAs($account)->getJson(route('pendamping.association.'.$route))
        ->assertOk()->assertJsonPath("$entry.$name", null)->assertJsonPath("$entry.assignment_id", $this->assignment->id)
        ->json("$entry.assignment_id");

    $this->withHeader('X-Account-Context', (string) $account->id)->deleteJson(route('pendamping.association.destroy', $id))->assertNoContent();
    $this->assertModelMissing($this->assignment);
    $this->getJson(route('pendamping.association.'.$route))->assertForbidden();
})->with(['participant', 'pendamping']);

test('a stale termination preserves a replacement assignment and the newer invitation', function () {
    config(['pendamping.termination_enabled' => true]);
    $replacement = User::factory()->create(['role_id' => $this->waliRole->id]);
    $code = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), ['recipient_email' => $replacement->email, 'method' => 'code'])
        ->assertCreated()->json('code');
    $this->actingAs($replacement)->postJson(route('pendamping.invitation.accept'), ['code' => $code])->assertCreated();
    $current = $this->participant->pendampingAssociation()->sole();

    $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), ['recipient_email' => 'another@example.test', 'method' => 'code'])->assertCreated();
    $nextInvitation = $this->participant->pendampingInvitation()->sole()->getAttributes();

    $url = route('pendamping.association.destroy', $this->assignment->id);
    $this->withHeader('X-Account-Context', (string) $this->participant->id)->deleteJson($url)->assertConflict();
    $this->actingAs($this->pendamping)->withHeader('X-Account-Context', (string) $this->pendamping->id)->deleteJson($url)->assertConflict();
    expect($this->participant->pendampingAssociation()->sole()->id)->toBe($current->id)
        ->and($this->participant->pendampingInvitation()->sole()->getAttributes())->toBe($nextInvitation);
});

test('participant termination rolls back if the invitation cannot be cleared', function () {
    config(['pendamping.termination_enabled' => true]);
    $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), ['recipient_email' => 'another@example.test', 'method' => 'code'])->assertCreated();
    $invitation = $this->participant->pendampingInvitation()->sole();
    DB::unprepared("CREATE TRIGGER reject_test_invitation_cleanup BEFORE DELETE ON pendamping_invitations BEGIN SELECT RAISE(ABORT, 'test failure'); END");

    $this->withHeader('X-Account-Context', (string) $this->participant->id)->deleteJson(route('pendamping.association.destroy', $this->assignment->id))
        ->assertServiceUnavailable()->assertDontSee('test failure');
    $this->assertModelExists($this->assignment);
    $this->assertModelExists($invitation);
});

test('an accepted association grants no guardian portal access and termination preserves case records', function () {
    config(['pendamping.termination_enabled' => true]);
    $other = User::factory()->create();
    $legacyGuardian = User::factory()->guardian()->create();
    DB::table('guardians')->insert(['user_id' => $legacyGuardian->id, 'ward_user_id' => $this->participant->id]);
    $interest = DB::table('interests')->insertGetId([
        'sender_id' => $other->id,
        'receiver_id' => $this->participant->id,
        'status' => 'LANJUT',
        'sender_approved_at' => now(),
        'receiver_approved_at' => now(),
        'sender_guardian_approved_at' => now(),
        'receiver_guardian_approved_at' => now(),
    ]);
    $room = DB::table('chat_rooms')->insertGetId(['interest_id' => $interest, 'status' => 'unlocked']);
    DB::table('messages')->insert(['room_id' => $room, 'sender_id' => $other->id, 'sender_role' => 'candidate', 'content' => 'Existing case message']);
    $tables = ['guardians', 'interests', 'chat_rooms', 'messages'];
    $caseRows = fn () => array_map(fn (string $table) => DB::table($table)->get()->all(), $tables);
    $before = $caseRows();

    $this->withoutVite();
    $this->actingAs($this->pendamping)->get(route('guardian.portal'))
        ->assertInertia(fn (Assert $page) => $page->where('interests', []));
    $this->getJson(route('pendamping.association.assignments'))->assertDontSee('Existing case message');
    $this->withHeader('X-Account-Context', (string) $this->pendamping->id)->deleteJson(route('pendamping.association.destroy', $this->assignment->id))->assertNoContent();
    expect($caseRows())->toEqual($before);
});

test('a missing or switched account cannot terminate even when both accounts are parties', function () {
    config(['pendamping.termination_enabled' => true]);
    $url = route('pendamping.association.destroy', $this->assignment->id);
    $this->actingAs($this->pendamping)->deleteJson($url)->assertConflict();
    $this->deleteJson($url, [], ['X-Account-Context' => (string) $this->participant->id])
        ->assertConflict()->assertJsonPath('code', 'account_context_changed');
    $this->assertModelExists($this->assignment);
});

test('sanctioned parties cannot use termination to bypass account lockout', function () {
    config(['pendamping.termination_enabled' => true]);
    $this->participant->update(['is_blocked' => true]);
    $this->actingAs($this->participant)
        ->withHeader('X-Account-Context', (string) $this->participant->id)
        ->deleteJson(route('pendamping.association.destroy', $this->assignment->id))
        ->assertRedirect(route('login'));
    $this->assertGuest();
    $this->assertModelExists($this->assignment);
});
