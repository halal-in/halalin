<?php

use App\Actions\Cv\CvPublicationLifecycle;
use App\Actions\RedeemPendampingInvitation;
use App\Actions\TerminatePendampingAssociation;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Events\MessageSent;
use App\Models\Interest;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use Illuminate\Support\Facades\Broadcast;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['team_testing.synthetic_identity' => true, 'team_testing.cv_publication' => true, 'team_testing.discovery' => true]);
    $moderator = User::factory()->moderator()->create();
    $account = function ($role, $gender) use ($moderator) {
        $user = User::factory()->{$role}()->create(['name' => 'Peserta Uji', 'date_of_birth' => '1995-01-01', 'location' => 'Solo']);
        $user->kycVerifications()->create([
            'test_gender' => $gender, 'NIK' => 'TEST'.bin2hex(random_bytes(6)),
            'ktp_url' => 'synthetic', 'selfie_photo_url' => 'synthetic',
            'status' => 'approved', 'reviewed_by' => $moderator->id, 'reviewed_at' => now(),
        ]);
        if ($role === 'candidate') {
            $user->cvDraft()->create(['lock_version' => 1, 'answers' => [
                'maritalStatus' => 'Belum pernah menikah', 'about' => 'Halo',
                'readiness' => 'Siap', 'criteria' => 'Baik', 'relocation' => 'Didiskusikan bersama',
            ]]);
            $authority = new TestCvPublicationAuthority(['displayName' => $user->name, 'city' => 'Solo']);
            (new CvPublicationLifecycle($authority))->publish($user, 1, null);
        }

        return $user;
    };
    $this->sender = $account('candidate', 'male');
    $this->receiver = $account('candidate', 'female');
    $this->first = $account('guardian', 'female');
    $this->second = $account('guardian', 'female');
    $this->replacement = $account('guardian', 'male');
    $this->assignment = $this->sender->pendampingAssociation()->create(['pendamping_id' => $this->first->id, 'accepted_at' => now()]);
    $this->other = $this->receiver->pendampingAssociation()->create(['pendamping_id' => $this->second->id, 'accepted_at' => now()]);
    $this->case = Interest::create([
        'sender_id' => $this->sender->id, 'receiver_id' => $this->receiver->id,
        'current_stage' => 1, 'status' => 'JEDA', 'sender_approved_at' => now(),
        'message' => 'Bismillah.', 'response_expires_at' => now()->addDay(),
    ]);
});

test('each side must have its own eligible pendamping', function ($reason) {
    match ($reason) {
        'same' => $this->other->update(['pendamping_id' => $this->first->id]),
        'pending' => $this->first->kycVerifications()->update(['status' => 'pending']),
        'suspended' => $this->first->update(['suspended_until' => now()->addDay()]),
        'missing' => $this->other->delete(),
    };
    $this->actingAs($this->receiver)->post(route('pengajuan.accept', $this->case))->assertSessionHasErrors('interest');
    expect($this->case->refresh()->receiver_approved_at)->toBeNull()
        ->and($this->case->sender_assignment_id)->toBeNull();
})->with(['same', 'pending', 'suspended', 'missing']);

test('retiring a case assignment pauses communication without transferring history or approval', function ($operation) {
    $this->actingAs($this->receiver)->post(route('pengajuan.accept', $this->case))->assertSessionHasNoErrors();
    $case = $this->case->refresh();
    expect($case->sender_assignment_id)->toBe($this->assignment->id)
        ->and($case->receiver_assignment_id)->toBe($this->other->id);
    $this->actingAs($this->first)->get('/guardian/portal')
        ->assertInertia(fn (Assert $page) => $page->where('interests.0.guardian_side', 'sender'));
    $this->post(route('guardian.interests.approve', $case))->assertRedirect();
    expect($case->refresh()->sender_guardian_approved_at)->not->toBeNull()
        ->and($case->receiver_guardian_approved_at)->toBeNull();
    $this->actingAs($this->second)->post(route('guardian.interests.approve', $case))->assertRedirect();
    $room = $case->refresh()->chatRoom;
    $room->update(['status' => 'unlocked']);
    $message = $room->messages()->create(['sender_id' => $this->first->id, 'sender_role' => 'guardian', 'content' => 'Riwayat']);
    $event = new MessageSent($message);
    $channel = Broadcast::getChannels()->get('chat.room.{roomId}');
    expect($channel($this->first, $room->id))->toBeTrue()
        ->and($event->broadcastOn())->toHaveCount(1)
        ->and($this->first->can('sendMessage', $room))->toBeTrue();

    if ($operation === 'replace') {
        $credentials = app(PendampingInvitationCredentials::class);
        $code = $credentials->generate();
        $this->sender->pendampingInvitation()->create([
            'credential_digest' => $credentials->digest($code),
            'recipient_email_fingerprint' => $credentials->fingerprint($this->replacement->email),
            'created_at' => now(), 'expires_at' => now()->addDay(),
        ]);
        $new = app(RedeemPendampingInvitation::class)->accept($this->replacement, $code);
        expect($new->id)->not->toBe($this->assignment->id);
    } else {
        config(['pendamping.termination_enabled' => true]);
        app(TerminatePendampingAssociation::class)->handle($this->first, $this->assignment->id);
    }

    expect($case->refresh()->status)->toBe('JEDA')
        ->and($case->sender_assignment_id)->toBe($this->assignment->id)
        ->and($room->refresh()->status)->toBe('locked')
        ->and($event->broadcastOn())->toBeEmpty();
    foreach ([$this->first, $this->replacement] as $actor) {
        expect($channel($actor, $room->id))->toBeFalse();
        $this->actingAs($actor)->get(route('chat', $room))->assertForbidden();
        $this->post(route('guardian.interests.approve', $case))->assertForbidden();
        $this->post(route('guardian.interests.pause', $case))->assertForbidden();
        $this->get('/guardian/portal')->assertInertia(fn (Assert $page) => $page->has('interests', 0));
    }
    $this->actingAs($this->sender)->post(route('taaruf.pause', $case))->assertForbidden();
    expect($case->refresh()->status)->toBe('JEDA');
    $this->post(route('chat.store', $room), ['content' => 'Uji'])->assertForbidden();
})->with(['replace', 'terminate']);
