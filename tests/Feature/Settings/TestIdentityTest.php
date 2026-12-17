<?php

use App\Models\KycVerification;
use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['team_testing.synthetic_identity' => true]);
    $this->owner = User::factory()->create(['date_of_birth' => '1996-01-01']);
    $this->actingAs($this->owner)->withHeader('X-Account-Context', (string) $this->owner->id);
});

test('a synthetic submission needs explicit moderator approval and never grants real KYC', function () {
    $this->get(route('profile.edit'))->assertInertia(fn (Assert $page) => $page->where('testIdentity', 'new'));
    $this->post(route('profile.test-identity'), ['test_gender' => 'female', 'status' => 'approved'])->assertRedirect();
    $kyc = KycVerification::sole();
    expect($kyc->approvedTestGender())->toBeNull();
    $this->post(route('profile.test-identity'), ['test_gender' => 'male'])->assertSessionHasErrors('test_gender');

    $this->actingAs(User::factory()->moderator()->create(), 'admin');
    $this->get(route('admin.kyc'))->assertInertia(fn (Assert $page) => $page
        ->where('applicants.0.synthetic', true)->where('applicants.0.gender', 'akhwat'));
    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'approve', 'checklist' => ['age']])
        ->assertSessionHasErrors('checklist');
    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'approve', 'checklist' => ['age', 'test_gender']])
        ->assertSessionHasNoErrors();

    expect($kyc->refresh()->approvedTestGender())->toBe('female')
        ->and($this->owner->refresh()->is_verified)->toBeFalse();
    $this->actingAs($this->owner, 'web')->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page->where('testIdentity', 'approved')->where('auth.user.is_verified', false));
    config(['team_testing.synthetic_identity' => false]);
    expect($kyc->approvedTestGender())->toBeNull();
});

test('disabled test identity rejects submissions and pending approvals independently of registration', function () {
    $this->post(route('profile.test-identity'), ['test_gender' => 'male'])->assertRedirect();
    config(['team_testing.synthetic_identity' => false, 'registration.use_placeholders' => true]);
    $this->post(route('profile.test-identity'), ['test_gender' => 'female'])->assertNotFound();
    $this->actingAs(User::factory()->moderator()->create(), 'admin');
    $this->post(route('admin.kyc.decide', KycVerification::sole()), ['decision' => 'approve', 'checklist' => ['age', 'test_gender']])
        ->assertNotFound();
    expect(KycVerification::sole()->status)->toBe('pending')
        ->and(KycVerification::forPanel()->count())->toBe(0);
});

test('test identity requires current account, valid gender and saved profile', function () {
    $this->post(route('profile.test-identity'), ['test_gender' => 'invalid'])->assertSessionHasErrors('test_gender');
    $this->owner->update(['location' => null]);
    $this->post(route('profile.test-identity'), ['test_gender' => 'male'])->assertSessionHasErrors('test_gender');
    $this->withHeader('X-Account-Context', '0')->post(route('profile.test-identity'), ['test_gender' => 'male'])->assertStatus(409);
    $this->assertDatabaseEmpty('kyc_verifications');
});

test('document routes cannot display or supersede a synthetic submission', function () {
    Storage::fake('local')->put('synthetic', 'fixture');
    $this->post(route('profile.test-identity'), ['test_gender' => 'female'])->assertSessionHasNoErrors();
    $test = KycVerification::sole();
    $this->get(route('onboarding'))->assertInertia(fn (Assert $page) => $page->where('testIdentity', 'pending'));
    $this->get(route('brandykeun.kyc.show'))->assertRedirect(route('profile.edit'));
    $this->post(route('brandykeun.kyc.store'))->assertForbidden();
    $this->get(route('brandykeun.kyc.document', [$test, 'ktp']))->assertNotFound();
    expect($test->refresh()->status)->toBe('pending');

    config(['team_testing.synthetic_identity' => false]);
    $this->get(route('brandykeun.kyc.show'))->assertInertia(fn (Assert $page) => $page->where('kyc', null));
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->where('testIdentity', null));
});

test('document history takes precedence over a stray synthetic submission', function () {
    $document = $this->owner->kycVerifications()->create([
        'NIK' => '1234567890123456', 'ktp_url' => 'ktp', 'selfie_photo_url' => 'selfie', 'status' => 'pending',
    ]);
    $synthetic = $this->owner->kycVerifications()->create([
        'test_gender' => 'male', 'NIK' => 'TEST123456789012', 'ktp_url' => 'synthetic',
        'selfie_photo_url' => 'synthetic', 'status' => 'pending',
    ]);
    $this->get(route('brandykeun.kyc.show'))->assertInertia(fn (Assert $page) => $page->where('kyc.id', $document->id));
    $this->get(route('profile.edit'))->assertInertia(fn (Assert $page) => $page->where('testIdentity', null));
    $this->post(route('profile.test-identity'), ['test_gender' => 'female'])->assertForbidden();

    $this->actingAs(User::factory()->moderator()->create(), 'admin')
        ->post(route('admin.kyc.decide', $synthetic), ['decision' => 'approve', 'checklist' => ['age', 'test_gender']])
        ->assertSessionHasErrors('decision');
    expect($synthetic->refresh()->status)->toBe('pending');
});
