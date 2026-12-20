<?php

use App\Domain\Cv\CvPublicationAuthority;
use App\Models\CvPublication;
use App\Models\User;

beforeEach(function () {
    config(['team_testing.synthetic_identity' => true, 'team_testing.cv_publication' => true]);
    $this->owner = User::factory()->create(['name' => 'Peserta', 'location' => 'Bandung', 'date_of_birth' => '1999-05-04']);
    $this->actingAs($this->owner)->withHeader('X-CV-Editor-Owner', (string) $this->owner->id);
    $this->kyc = $this->owner->kycVerifications()->create([
        'test_gender' => 'female', 'NIK' => 'TEST123456789012', 'ktp_url' => 'synthetic',
        'selfie_photo_url' => 'synthetic', 'status' => 'approved',
        'reviewed_by' => User::factory()->moderator()->create()->id, 'reviewed_at' => now(),
    ]);
    $this->draft = $this->owner->cvDraft()->create(['lock_version' => 1, 'answers' => [
        'maritalStatus' => 'Belum pernah menikah', 'about' => 'Saya suka mengenal orang lain melalui diskusi yang hangat dan terbuka.',
        'readiness' => 'Saya siap membangun rumah tangga melalui komunikasi dan kompromi yang sehat.',
        'criteria' => 'Saya mengharapkan pasangan yang menghormati, setia, dan memiliki tujuan hidup.',
        'relocation' => 'Didiskusikan bersama', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
    ]]);
    $this->payload = [
        'action' => 'publish', 'state_token' => null, 'lock_version' => 1,
        'profile' => ['displayName' => 'Peserta', 'city' => 'Bandung'],
    ];
});

test('explicit publication respects privacy and withdrawal still works after approval lapses', function () {
    $settings = $this->putJson(route('cv.visibility.update'), [
        'state_token' => null, 'preferences' => ['education' => 'owner_only'],
    ])->assertOk()->assertJsonPath('test_publication', true);
    $this->payload['state_token'] = $settings->json('state_token');
    $response = $this->putJson(route('cv.publication'), $this->payload)->assertOk()
        ->assertJsonPath('status', 'published')->assertJsonMissingPath('snapshot');
    $limits = CvPublication::sole()->snapshot['authorized_visibility'];
    expect(array_keys(array_filter($limits, fn ($v) => $v === 'catalog')))
        ->toEqualCanonicalizing(['displayName', 'city', 'occupation'])
        ->and($limits['education'])->toBe('owner_only')
        ->and(app()->bound(CvPublicationAuthority::class))->toBeFalse();

    $this->putJson(route('cv.publication'), $this->payload)->assertConflict();
    $this->kyc->update(['status' => 'rejected']);
    $this->putJson(route('cv.publication'), [
        'action' => 'withdraw', 'state_token' => $response->json('state_token'),
    ])->assertOk()->assertJsonPath('status', 'withdrawn');
    expect(CvPublication::sole()->withdrawn_at)->not->toBeNull();
});

test('publication requires an enabled environment and current owner context', function () {
    $this->withHeader('X-CV-Editor-Owner', '0')->putJson(route('cv.publication'), $this->payload)->assertForbidden();
    config(['team_testing.cv_publication' => false, 'registration.use_placeholders' => true]);
    $this->withHeader('X-CV-Editor-Owner', (string) $this->owner->id)
        ->putJson(route('cv.publication'), $this->payload)->assertNotFound();
    $this->assertDatabaseEmpty('cv_publications');
});

test('publication does not wait for identity approval but rechecks age and saved content', function () {
    $this->kyc->update(['status' => 'pending']);
    $this->owner->update(['date_of_birth' => null]);
    $this->putJson(route('cv.publication'), $this->payload)->assertForbidden();
    $this->owner->update(['date_of_birth' => '1998-06-01', 'location' => 'Depok']);
    $this->putJson(route('cv.publication'), $this->payload)->assertConflict();
    $this->payload['profile']['city'] = 'Depok';
    $this->draft->update(['answers' => ['about' => 'Tidak lengkap']]);
    $this->putJson(route('cv.publication'), $this->payload)->assertUnprocessable();
    $this->assertDatabaseEmpty('cv_publications');
});
