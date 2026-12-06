<?php

use App\Models\AuditLog;
use App\Models\KycVerification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

function pendingKyc(array $userAttrs = [], array $kycAttrs = []): KycVerification
{
    $user = makeParticipant(array_merge(['is_verified' => false], $userAttrs));

    return KycVerification::create(array_merge([
        'user_id' => $user->id, 'NIK' => '3201293849200001',
        'ktp_url' => 'kyc/ktp/1.jpg', 'selfie_photo_url' => 'kyc/selfie/1.jpg',
        'status' => 'pending', 'ocr_score' => 98, 'liveness_score' => 99, 'face_match_score' => 96,
    ], $kycAttrs));
}

const ALL_CHECKS = ['ktp', 'selfie', 'nik', 'age'];

test('the queue lists pending kyc, priority first', function () {
    actingAsModerator();
    $normal = pendingKyc(['name' => 'Biasa']);
    $priority = pendingKyc(['name' => 'Prioritas'], ['is_priority' => true]);
    pendingKyc(['name' => 'Sudah'], ['status' => 'approved']);

    $this->get(route('admin.kyc'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/kyc')
        ->has('applicants', 2)
        ->where('applicants.0.name', 'Prioritas')
        ->where('applicants.1.name', 'Biasa')
        ->has('applicants.0.checklist', 4)
        ->has('approved', 1)
        ->where('canDecide', true));
});

test('approving needs all four checklist criteria, checked on the server', function () {
    actingAsModerator('reviewer_kyc', ['kyc_view', 'kyc_decide']);
    $kyc = pendingKyc();

    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'approve', 'checklist' => ['ktp', 'selfie']])
        ->assertSessionHasErrors('checklist');

    expect($kyc->fresh()->status)->toBe('pending');
});

test('approving verifies the user and records who decided', function () {
    $mod = actingAsModerator('reviewer_kyc', ['kyc_view', 'kyc_decide']);
    $kyc = pendingKyc();

    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'approve', 'checklist' => ALL_CHECKS])->assertRedirect();

    $kyc->refresh();
    expect($kyc->status)->toBe('approved')
        ->and($kyc->reviewed_by)->toBe($mod->id)
        ->and($kyc->reviewed_at)->not->toBeNull()
        ->and($kyc->checklist)->toBe(['ktp' => true, 'selfie' => true, 'nik' => true, 'age' => true])
        ->and($kyc->user->is_verified)->toBeTrue()
        ->and(AuditLog::where('action', 'kyc.approved')->where('actor_id', $mod->id)->exists())->toBeTrue();
});

test('reject and reupload keep the user unverified', function (string $decision, string $status) {
    actingAsModerator();
    $kyc = pendingKyc();

    $this->post(route('admin.kyc.decide', $kyc), ['decision' => $decision, 'note' => 'Foto buram'])->assertRedirect();

    expect($kyc->fresh()->status)->toBe($status)
        ->and($kyc->fresh()->review_note)->toBe('Foto buram')
        ->and($kyc->user->fresh()->is_verified)->toBeFalse();
})->with([['reject', 'rejected'], ['reupload', 'reupload']]);

test('a file that was already decided cannot be decided again', function () {
    actingAsModerator();
    $kyc = pendingKyc([], ['status' => 'rejected']);

    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'approve', 'checklist' => ALL_CHECKS])
        ->assertSessionHasErrors('decision');

    expect($kyc->fresh()->status)->toBe('rejected');
});

test('deciding needs the kyc_decide permission, viewing does not', function () {
    actingAsModerator('reviewer_kyc', ['kyc_view']);
    $kyc = pendingKyc();

    $this->get(route('admin.kyc'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('canDecide', false));
    $this->post(route('admin.kyc.decide', $kyc), ['decision' => 'reject'])->assertForbidden();
});

test('a moderator note is saved on the file', function () {
    actingAsModerator();
    $kyc = pendingKyc();

    $this->post(route('admin.kyc.note', $kyc), ['note' => ''])->assertSessionHasErrors('note');
    $this->post(route('admin.kyc.note', $kyc), ['note' => 'Cek ulang hologram'])->assertRedirect();

    expect($kyc->fresh()->review_note)->toBe('Cek ulang hologram');
});
