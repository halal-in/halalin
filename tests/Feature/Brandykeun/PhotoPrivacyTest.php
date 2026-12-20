<?php

use App\Models\Guardian;
use App\Models\Interest;
use App\Models\PhotoAccessGrant;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserPhoto;
use App\Services\Brandykeun\PhotoGrantService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
});

function privacyPngUpload(string $name = 'foto-privat.png'): UploadedFile
{
    // 1x1 valid PNG binary (works without PHP GD extension).
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=');

    return UploadedFile::fake()->createWithContent($name, $png);
}

function createActiveTaarufPair(bool $verifiedPendamping = true): array
{
    $owner = User::factory()->candidate()->female()->create(['is_verified' => true]);
    $partner = User::factory()->candidate()->male()->create(['is_verified' => true]);
    $pendamping = User::factory()->guardian()->create(['is_verified' => $verifiedPendamping]);

    Guardian::create([
        'user_id' => $pendamping->id,
        'ward_user_id' => $owner->id,
    ]);

    $interest = Interest::create([
        'sender_id' => $partner->id,
        'receiver_id' => $owner->id,
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 2,
        'sender_approved_at' => now(),
        'receiver_approved_at' => now(),
        'sender_guardian_approved_at' => now(),
        'receiver_guardian_approved_at' => now(),
    ]);

    return [$owner, $partner, $pendamping, $interest];
}

test('private photo upload allows owner stream and blocks strangers', function () {
    [$owner, $partner, $pendamping] = createActiveTaarufPair();
    $stranger = User::factory()->candidate()->create(['is_verified' => true]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), [
            'photo' => privacyPngUpload(),
        ])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->whereNull('replaced_at')->sole();

    expect($photo->storage_path)->toStartWith("private-photos/{$owner->id}/");
    Storage::disk('local')->assertExists($photo->storage_path);

    $ownerResponse = $this->actingAs($owner)
        ->get(route('brandykeun.privacy.view', $photo));

    $ownerResponse->assertOk();
    expect($ownerResponse->headers->get('Cache-Control'))
        ->toContain('private')
        ->toContain('no-store');

    $this->actingAs($stranger)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();

    $this->actingAs($pendamping)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();
});

test('grant request is only permitted for active taaruf partner with verified pendamping', function () {
    [$owner, $partner, , $activeInterest] = createActiveTaarufPair(verifiedPendamping: true);
    $stranger = User::factory()->candidate()->male()->create(['is_verified' => true]);
    $otherUser = User::factory()->candidate()->female()->create(['is_verified' => true]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    // Unrelated interest rejected.
    $unrelatedInterest = Interest::create([
        'sender_id' => $stranger->id,
        'receiver_id' => $otherUser->id,
        'status' => Interest::STATUS_LANJUT,
        'current_stage' => 2,
        'receiver_approved_at' => now(),
    ]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $unrelatedInterest->id,
        ])
        ->assertForbidden();

    // Terminated interest rejected.
    $stoppedInterest = Interest::create([
        'sender_id' => $stranger->id,
        'receiver_id' => $owner->id,
        'status' => Interest::STATUS_BERHENTI,
        'current_stage' => 1,
        'receiver_approved_at' => now(),
    ]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $stoppedInterest->id,
        ])
        ->assertSessionHasErrors('interest_id');

    // Unapproved pending stage-1 interest rejected.
    $pendingInterest = Interest::create([
        'sender_id' => $stranger->id,
        'receiver_id' => $owner->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'receiver_approved_at' => null,
    ]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $pendingInterest->id,
        ])
        ->assertSessionHasErrors('interest_id');

    expect(PhotoAccessGrant::count())->toBe(0);

    // Active ta'aruf partner succeeds -> pending_pendamping.
    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $activeInterest->id,
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $grant = PhotoAccessGrant::sole();
    expect($grant->status)->toBe('pending_pendamping')
        ->and($grant->owner_id)->toBe($owner->id)
        ->and($grant->recipient_id)->toBe($partner->id)
        ->and($grant->interest_id)->toBe($activeInterest->id);
});

test('grant request fails when owner has no verified pendamping', function () {
    [$owner, , , $activeInterest] = createActiveTaarufPair(verifiedPendamping: false);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $activeInterest->id,
        ])
        ->assertSessionHasErrors('pendamping');

    expect(PhotoAccessGrant::count())->toBe(0);
});

test('pendamping confirms grant without receiving any photo url or preview and recipient can stream', function () {
    [$owner, $partner, $pendamping, $interest] = createActiveTaarufPair();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $interest->id,
        ])
        ->assertRedirect();

    $grant = PhotoAccessGrant::sole();

    // T16: Pendamping privacy index never exposes photoId or viewUrl.
    $this->actingAs($pendamping)
        ->get(route('brandykeun.privacy.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('privacy/photos')
            ->has('pendampingPendingGrants', 1)
            ->where('pendampingPendingGrants.0.id', $grant->id)
            ->where('pendampingPendingGrants.0.ownerName', $owner->name)
            ->where('pendampingPendingGrants.0.recipientName', $partner->name)
            ->where('pendampingPendingGrants.0.interestId', $interest->id)
            ->missing('pendampingPendingGrants.0.photoId')
            ->missing('pendampingPendingGrants.0.photo_id')
            ->missing('pendampingPendingGrants.0.viewUrl')
            ->missing('pendampingPendingGrants.0.storage_path')
        );

    // T17: Confirmation response contains no photo URL or bytes; pendamping remains blocked from viewing photo.
    $confirmResponse = $this->actingAs($pendamping)
        ->post(route('brandykeun.privacy.confirm', $grant));

    $confirmResponse->assertRedirect();
    expect($confirmResponse->getContent())->not->toContain(route('brandykeun.privacy.view', $photo));

    $grant->refresh();
    expect($grant->status)->toBe('active')
        ->and($grant->confirmed_by_pendamping_id)->toBe($pendamping->id)
        ->and($grant->confirmed_at)->not->toBeNull();

    // Pendamping still cannot view the photo itself.
    $this->actingAs($pendamping)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();

    // Recipient can now stream the photo.
    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertOk();
});

test('unverified pendamping and non-pendamping cannot confirm grant', function () {
    [$owner, , $unverifiedPendamping, $interest] = createActiveTaarufPair(verifiedPendamping: false);
    $otherGuardian = User::factory()->guardian()->create(['is_verified' => true]);

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    $grant = PhotoAccessGrant::create([
        'photo_id' => $photo->id,
        'owner_id' => $owner->id,
        'recipient_id' => $interest->sender_id,
        'interest_id' => $interest->id,
        'status' => 'pending_pendamping',
    ]);

    $this->actingAs($unverifiedPendamping)
        ->post(route('brandykeun.privacy.confirm', $grant))
        ->assertForbidden();

    $this->actingAs($otherGuardian)
        ->post(route('brandykeun.privacy.confirm', $grant))
        ->assertForbidden();

    expect($grant->fresh()->status)->toBe('pending_pendamping');
});

test('manual revoke immediately blocks photo streaming', function () {
    [$owner, $partner, $pendamping, $interest] = createActiveTaarufPair();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $interest->id,
        ]);

    $grant = PhotoAccessGrant::sole();

    $this->actingAs($pendamping)
        ->post(route('brandykeun.privacy.confirm', $grant))
        ->assertRedirect();

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertOk();

    // Owner revokes manually.
    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.revoke', $grant))
        ->assertRedirect();

    $grant->refresh();
    expect($grant->status)->toBe('revoked')
        ->and($grant->revoked_reason)->toBe('manual')
        ->and($grant->revoked_at)->not->toBeNull();

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();
});

test('replacing or deleting photo revokes active grants and returns 403 on stream', function () {
    [$owner, $partner, $pendamping, $interest] = createActiveTaarufPair();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload('first.png')])
        ->assertRedirect();

    $firstPhoto = UserPhoto::where('user_id', $owner->id)->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $firstPhoto->id,
            'interest_id' => $interest->id,
        ]);

    $firstGrant = PhotoAccessGrant::sole();

    $this->actingAs($pendamping)
        ->post(route('brandykeun.privacy.confirm', $firstGrant))
        ->assertRedirect();

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $firstPhoto))
        ->assertOk();

    // Replace photo.
    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload('second.png')])
        ->assertRedirect();

    $firstPhoto->refresh();
    $firstGrant->refresh();

    expect($firstPhoto->replaced_at)->not->toBeNull()
        ->and($firstGrant->status)->toBe('revoked')
        ->and($firstGrant->revoked_reason)->toBe('photo_replaced');

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $firstPhoto))
        ->assertForbidden();

    // Delete second photo.
    $secondPhoto = UserPhoto::where('user_id', $owner->id)->whereNull('replaced_at')->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $secondPhoto->id,
            'interest_id' => $interest->id,
        ]);
    $secondGrant = PhotoAccessGrant::where('photo_id', $secondPhoto->id)->sole();

    $this->actingAs($pendamping)
        ->post(route('brandykeun.privacy.confirm', $secondGrant))
        ->assertRedirect();

    $this->actingAs($owner)
        ->delete(route('brandykeun.privacy.destroy', $secondPhoto))
        ->assertRedirect();

    expect($secondPhoto->fresh()->replaced_at)->not->toBeNull()
        ->and($secondGrant->fresh()->status)->toBe('revoked');

    Storage::disk('local')->assertMissing($secondPhoto->storage_path);

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $secondPhoto))
        ->assertForbidden();
});

test('blocking user revokes grants and blocks streaming immediately', function () {
    [$owner, $partner, $pendamping, $interest] = createActiveTaarufPair();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.upload'), ['photo' => privacyPngUpload()])
        ->assertRedirect();

    $photo = UserPhoto::where('user_id', $owner->id)->sole();

    $this->actingAs($owner)
        ->post(route('brandykeun.privacy.grant'), [
            'photo_id' => $photo->id,
            'interest_id' => $interest->id,
        ]);

    $grant = PhotoAccessGrant::sole();

    $this->actingAs($pendamping)
        ->post(route('brandykeun.privacy.confirm', $grant))
        ->assertRedirect();

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertOk();

    UserBlock::create([
        'blocker_id' => $owner->id,
        'blocked_id' => $partner->id,
        'reason' => 'Keamanan',
    ]);

    app(PhotoGrantService::class)->revokeAllBetween($owner->id, $partner->id, 'blocked');

    expect($grant->fresh()->status)->toBe('revoked')
        ->and($grant->fresh()->revoked_reason)->toBe('blocked');

    $this->actingAs($partner)
        ->get(route('brandykeun.privacy.view', $photo))
        ->assertForbidden();
});
