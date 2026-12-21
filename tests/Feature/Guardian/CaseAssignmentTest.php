<?php

use App\Actions\Cv\CvPublicationLifecycle;
use App\Actions\RedeemPendampingInvitation;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Events\MessageSent;
use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\PhotoAccessGrant;
use App\Models\User;
use App\Models\UserPhoto;
use App\Services\Brandykeun\PhotoGrantService;
use App\Support\PendampingInvitationCredentials;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Storage;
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
                'maritalStatus' => 'Belum pernah menikah', 'about' => 'Halo: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
                'readiness' => 'Siap, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.', 'criteria' => 'Baik: pasangan yang beriman, setia, dan menghargai keluarga besar.', 'relocation' => 'Didiskusikan bersama', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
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
    $this->makeCase = fn () => Interest::create([
        'sender_id' => $this->sender->id, 'receiver_id' => $this->receiver->id,
        'current_stage' => 1, 'status' => 'JEDA', 'sender_approved_at' => now(),
        'message' => 'Bismillah.', 'response_expires_at' => now()->addDay(),
    ]);
});

test('each side must have its own eligible pendamping', function ($reason) {
    $this->case = ($this->makeCase)();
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
    $this->case = ($this->makeCase)();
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
    $keys = route('brandykeun.e2ee.room-keys.show', $room);
    $this->actingAs($this->sender)->getJson($keys)->assertOk()
        ->assertJsonPath('memberIds', [$this->sender->id, $this->receiver->id, $this->first->id, $this->second->id]);
    $message = $room->messages()->create(['sender_id' => $this->first->id, 'sender_role' => 'guardian', 'content' => 'Riwayat']);
    $event = new MessageSent($message);
    $channel = Broadcast::getChannels()->get('chat.room.{roomId}');
    expect($channel($this->first, $room->id))->toBeTrue()
        ->and($event->broadcastOn())->toHaveCount(1)
        ->and($this->first->can('sendMessage', $room))->toBeTrue();

    $this->first->update(['is_verified' => true]);
    $this->replacement->update(['is_verified' => true]);
    $photo = UserPhoto::create(['user_id' => $this->sender->id, 'storage_path' => 'private.png', 'mime_type' => 'image/png']);
    $photos = app(PhotoGrantService::class);
    $grant = $photos->requestGrant($this->sender, $photo, $case);
    if ($operation === 'terminate') {
        $photos->confirmAsPendamping($this->first, $grant);
        expect($photos->canViewPhoto($this->receiver, $photo))->toBeTrue();
    }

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
        $this->actingAs($this->first)
            ->withHeader('X-Account-Context', (string) $this->first->id)
            ->deleteJson(route('pendamping.association.destroy', $this->assignment->id))->assertNoContent();
    }

    expect($grant->refresh()->status)->toBe('revoked')
        ->and($photos->canViewPhoto($this->receiver, $photo))->toBeFalse();
    $this->actingAs($this->replacement)->post(route('brandykeun.privacy.confirm', $grant))->assertForbidden();

    expect($case->refresh()->status)->toBe('JEDA')
        ->and($case->sender_assignment_id)->toBe($this->assignment->id)
        ->and($room->refresh()->status)->toBe('locked')
        ->and($event->broadcastOn())->toBeEmpty();
    foreach ([$this->first, $this->replacement] as $actor) {
        expect($channel($actor, $room->id))->toBeFalse();
        $this->actingAs($actor)->get(route('chat', $room))->assertForbidden();
        $this->getJson($keys)->assertForbidden();
        $this->post(route('guardian.interests.approve', $case))->assertForbidden();
        $this->post(route('guardian.interests.pause', $case))->assertForbidden();
        $this->get('/guardian/portal')->assertInertia(fn (Assert $page) => $page->has('interests', 0));
    }
    $this->actingAs($this->sender)->getJson($keys)->assertOk()
        ->assertJsonPath('memberIds', [$this->sender->id, $this->receiver->id]);
    $this->postJson(route('brandykeun.e2ee.room-keys.store', $room), [
        'key_version' => 1,
        'keys' => [['user_id' => $this->replacement->id, 'encrypted_room_key' => 'fixture']],
    ])->assertUnprocessable()->assertJsonValidationErrors('keys.0.user_id');
    $this->post(route('taaruf.pause', $case))->assertForbidden();
    expect($case->refresh()->status)->toBe('JEDA');
    $this->post(route('chat.store', $room), ['content' => 'Uji'])->assertForbidden();
})->with(['replace', 'terminate']);

test('confirmation submits the catalog publication once and binds both guardians before acceptance', function () {
    $this->freezeSecond();
    $cv = CvPublication::where('user_id', $this->receiver->id)->sole();
    $page = $this->actingAs($this->sender)->get(route('pengajuan.create', $cv))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('pengajuan/konfirmasi')
            ->where('candidate.id', $cv->id)->missing('candidate.user_id')->missing('receiver_id'));
    $payload = ['publication_id' => $cv->id, 'confirmation' => $page->inertiaProps('confirmation'), 'message' => 'Bismillah.'];
    $this->post(route('pengajuan.store'), ['message' => 'wa.me/628123456789'] + $payload)->assertSessionHasErrors('message');
    $this->post(route('pengajuan.store'), ['receiver_id' => $this->sender->id] + $payload)->assertSessionHasErrors('receiver_id');
    $this->assertDatabaseEmpty('interests');
    $response = $this->post(route('pengajuan.store'), $payload)->assertSessionHasNoErrors();
    $case = Interest::sole();
    $response->assertRedirect(route('pengajuan.show', $case));
    expect($case->sender_id)->toBe($this->sender->id)
        ->and($case->receiver_id)->toBe($this->receiver->id)
        ->and($case->sender_assignment_id)->toBe($this->assignment->id)
        ->and($case->receiver_assignment_id)->toBe($this->other->id)
        ->and($case->isAwaitingResponse())->toBeTrue()
        ->and($case->response_expires_at->equalTo(now()->addDays(config('taaruf.response_deadline_days'))))->toBeTrue()
        ->and($this->first->can('view', $case))->toBeFalse();
    $this->post(route('pengajuan.store'), $payload)->assertNotFound();
    $this->assertDatabaseCount('interests', 1);
    $this->actingAs($this->receiver)->post(route('pengajuan.accept', $case))->assertSessionHasNoErrors();
    expect($this->first->can('view', $case->refresh()))->toBeTrue();
});

test('a previously reviewed proposal cannot survive changed eligibility', function ($change) {
    $cv = CvPublication::where('user_id', $this->receiver->id)->sole();
    $confirmation = $this->actingAs($this->sender)->get(route('pengajuan.create', $cv))->inertiaProps('confirmation');
    $payload = ['publication_id' => $cv->id, 'confirmation' => $confirmation];
    if ($change === 'replacement') {
        $this->other->delete();
        $this->receiver->pendampingAssociation()->create(['pendamping_id' => $this->replacement->id, 'accepted_at' => now()]);
        $this->post(route('pengajuan.store'), $payload)->assertSessionHasErrors('confirmation');
    } else {
        $cv->forceFill(['withdrawn_at' => now()])->save();
        $this->post(route('pengajuan.store'), $payload)->assertNotFound();
        $this->get(route('pengajuan.create', $cv))->assertNotFound();
    }
    $this->assertDatabaseEmpty('interests');
})->with(['replacement', 'withdrawal']);

test('both assignment views reflect current eligibility without granting case access', function () {
    foreach (['eligible', 'pending_eligibility'] as $status) {
        $this->actingAs($this->sender)->getJson(route('pendamping.association.show'))
            ->assertOk()->assertJsonPath('association.status', $status);
        $this->actingAs($this->first)->getJson(route('pendamping.association.assignments'))
            ->assertOk()->assertJsonPath('assignments.0.status', $status);
        $this->sender->kycVerifications()->update(['status' => 'pending']);
    }
});

test('an account assignment cannot receive keys for an unrelated legacy case', function () {
    $case = ($this->makeCase)();
    $room = $case->chatRoom()->create(['status' => 'locked']);
    $this->actingAs($this->sender)->getJson(route('brandykeun.e2ee.room-keys.show', $room))
        ->assertOk()->assertJsonPath('memberIds', [$this->sender->id, $this->receiver->id]);
});

test('only the verified case guardian can authorize a photo while the case is active', function () {
    Storage::fake('local')->put('private.png', 'private fixture');
    $case = ($this->makeCase)();
    $this->actingAs($this->receiver)->post(route('pengajuan.accept', $case))->assertSessionHasNoErrors();
    foreach ([$this->first, $this->second] as $guardian) {
        $this->actingAs($guardian)->post(route('guardian.interests.approve', $case))->assertSessionHasNoErrors();
    }

    $photo = UserPhoto::create(['user_id' => $this->sender->id, 'storage_path' => 'private.png', 'mime_type' => 'image/png']);
    $input = ['photo_id' => $photo->id, 'interest_id' => $case->id];
    $this->actingAs($this->sender)->postJson(route('brandykeun.privacy.grant'), $input)
        ->assertUnprocessable()->assertJsonValidationErrors('pendamping');
    $this->first->update(['is_verified' => true]);
    $this->second->update(['is_verified' => true]);
    $this->post(route('brandykeun.privacy.grant'), $input)->assertSessionHasNoErrors();
    $grant = PhotoAccessGrant::sole();
    $confirm = route('brandykeun.privacy.confirm', $grant);
    $this->actingAs($this->second)->post($confirm)->assertForbidden();
    $this->actingAs($this->first)->post($confirm)->assertSessionHasNoErrors();

    $view = route('brandykeun.privacy.view', $photo);
    $this->actingAs($this->receiver)->get($view)->assertOk();
    $this->first->update(['is_verified' => false]);
    $this->get($view)->assertForbidden();
    $this->first->update(['is_verified' => true]);
    $case->refresh()->update(['status' => Interest::STATUS_JEDA]);
    $this->get($view)->assertForbidden();
});

test('account links alone cannot expose or confirm a legacy photo request', function () {
    $this->first->update(['is_verified' => true]);
    $case = ($this->makeCase)();
    $case->update(['status' => Interest::STATUS_LANJUT, 'receiver_approved_at' => now()]);
    $photo = UserPhoto::create(['user_id' => $this->sender->id, 'storage_path' => 'private.png', 'mime_type' => 'image/png']);
    $grant = PhotoAccessGrant::create([
        'owner_id' => $this->sender->id, 'recipient_id' => $this->receiver->id,
        'photo_id' => $photo->id, 'interest_id' => $case->id, 'status' => 'pending_pendamping',
    ]);
    $this->actingAs($this->first)->get(route('brandykeun.privacy.index'))
        ->assertInertia(fn (Assert $page) => $page->has('pendampingPendingGrants', 0));
    $this->post(route('brandykeun.privacy.confirm', $grant))->assertForbidden();
});
