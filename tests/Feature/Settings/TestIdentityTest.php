<?php

use App\Models\KycVerification;
use App\Models\User;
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
