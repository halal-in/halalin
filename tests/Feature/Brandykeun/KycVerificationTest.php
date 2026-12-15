<?php

use App\Models\KycVerification;
use App\Models\Role;
use App\Models\User;
use App\Services\Brandykeun\KycEvaluatorService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
});

function fakePngUpload(string $filename, int $width, int $height): UploadedFile
{
    $ihdr = 'IHDR'.pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0);
    $idat = "IDAT\x78\x9c\x63\x00\x01\x00\x00\x05\x00\x01";
    $iend = 'IEND';

    $png = "\x89PNG\r\n\x1a\n"
        .pack('N', 13).$ihdr.pack('N', crc32($ihdr))
        .pack('N', strlen($idat) - 4).$idat.pack('N', crc32($idat))
        .pack('N', 0).$iend.pack('N', crc32($iend));

    return UploadedFile::fake()->createWithContent($filename, $png);
}

function adultNik(bool $female = false, string $suffix = '0001'): string
{
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(24)->subDay();
    $day = (int) $dob->format('d') + ($female ? 40 : 0);

    return sprintf('320101%02d%s%s%s', $day, $dob->format('m'), $dob->format('y'), $suffix);
}

function underageNik(int $age = 17): string
{
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears($age)->subDay();

    return sprintf('320101%s%s%s0001', $dob->format('d'), $dob->format('m'), $dob->format('y'));
}

function createModeratorWithPermissions(string $roleName, array $permissions): User
{
    $user = User::factory()->moderator($roleName)->create();
    $role = Role::where('name', $roleName)->firstOrFail();
    $role->permissions()->delete();

    foreach ($permissions as $permission) {
        $role->permissions()->create(['permission' => $permission]);
    }

    return $user->fresh();
}

function passingAiFields(array $overrides = []): array
{
    return array_merge([
        'ai_ktp_face_detected' => true,
        'ai_selfie_face_detected' => true,
        'ai_face_match_score' => 84,
        'ai_liveness_score' => 88,
        'ai_ocr_score' => 86,
        'ai_ocr_nik_matched' => true,
        'ai_ktp_authentic' => true,
        'ai_selfie_ktp_detected' => true,
        'ai_warnings' => [],
    ], $overrides);
}

test('authenticated participant can view the kyc verification page', function () {
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $this->actingAs($user)
        ->get(route('brandykeun.kyc.show'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('kyc/verification')
            ->where('kyc', null)
            ->where('minimumAge', 19)
            ->where('isVerified', false));
});

test('sharp valid adult upload with passing AI signals is auto-approved and marks user verified', function () {
    $user = User::factory()->candidate()->create(['is_verified' => false]);
    $nik = adultNik(false, '0011');

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $nik,
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 84.5,
            'client_blur_selfie' => 88.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('approved')
        ->and($kyc->verification_method)->toBe('auto')
        ->and($kyc->is_priority)->toBeFalse()
        ->and($kyc->face_match_score)->toBe(84)
        ->and($kyc->ocr_score)->toBeGreaterThanOrEqual(60)
        ->and($kyc->liveness_score)->toBeGreaterThanOrEqual(70)
        ->and($kyc->watermarked_at)->not->toBeNull()
        ->and($kyc->nik_hash)->toBe(app(KycEvaluatorService::class)->hashNik($nik))
        ->and($user->fresh()->is_verified)->toBeTrue();

    Storage::disk('local')->assertExists($kyc->ktp_url);
    Storage::disk('local')->assertExists($kyc->selfie_photo_url);

    $this->actingAs($user->fresh())
        ->get(route('brandykeun.kyc.show'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('kyc/verification')
            ->where('isVerified', true)
            ->where('kyc.status', 'approved')
            ->where('kyc.faceMatchScore', 84));
});

test('cat or non-KTP sharp upload routes to manual priority queue with autoCheckNotes on EAAA admin kyc page', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Kandidat Kucing',
        'is_verified' => false,
    ]);

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => adultNik(false, '0012'),
            'ktp' => fakePngUpload('cat.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 88.0,
            'client_blur_selfie' => 86.0,
            'client_watermarked' => true,
            ...passingAiFields([
                'ai_ktp_face_detected' => false,
                'ai_ocr_score' => 10,
                'ai_ktp_authentic' => false,
                'ai_ocr_nik_matched' => false,
            ]),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($kyc->auto_check_notes)->not->toBeEmpty()
        ->and($user->fresh()->is_verified)->toBeFalse();

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 1)
            ->where('applicants.0.id', $kyc->id)
            ->where('applicants.0.name', 'Kandidat Kucing')
            ->where('applicants.0.priority', true)
            ->where('applicants.0.autoCheckNotes', fn ($notes) => count($notes) > 0));
});

test('low face-match upload routes to manual priority queue and shows similarity on EAAA admin kyc page', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Kandidat Wajah Berbeda',
        'is_verified' => false,
    ]);

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => adultNik(true, '0013'),
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 86.0,
            'client_blur_selfie' => 84.0,
            'client_watermarked' => true,
            ...passingAiFields([
                'ai_face_match_score' => 40,
            ]),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($kyc->face_match_score)->toBe(40)
        ->and($user->fresh()->is_verified)->toBeFalse();

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 1)
            ->where('applicants.0.id', $kyc->id)
            ->where('applicants.0.priority', true)
            ->where('applicants.0.selfie.similarity', 40));
});

test('blurry upload enters manual priority queue visible on EAAA admin kyc page', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Kandidat Blur',
        'is_verified' => false,
    ]);

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => adultNik(true, '0022'),
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 24.0,
            'client_blur_selfie' => 80.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($user->fresh()->is_verified)->toBeFalse();

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 1)
            ->where('applicants.0.id', $kyc->id)
            ->where('applicants.0.name', 'Kandidat Blur')
            ->where('applicants.0.priority', true));
});

test('upload missing AI fields safely routes to manual review', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Kandidat Tanpa AI',
        'is_verified' => false,
    ]);

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => adultNik(false, '0033'),
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 86.0,
            'client_blur_selfie' => 86.0,
            'client_watermarked' => true,
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($kyc->face_match_score)->toBeNull()
        ->and($user->fresh()->is_verified)->toBeFalse();
});

test('underage NIK below 19 is rejected automatically (T01)', function () {
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => underageNik(17),
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 90.0,
            'client_blur_selfie' => 90.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->first();

    expect($kyc)->not->toBeNull()
        ->and($kyc->status)->toBe('rejected')
        ->and($kyc->verification_method)->toBe('auto')
        ->and($kyc->auto_check_notes[0])->toContain('19 tahun')
        ->and($user->fresh()->is_verified)->toBeFalse();
});

test('duplicate NIK submission is rejected with neutral message without db error (T04)', function () {
    $firstUser = User::factory()->candidate()->create(['is_verified' => false]);
    $secondUser = User::factory()->candidate()->create(['is_verified' => false]);
    $sharedNik = adultNik(false, '0099');

    $this->actingAs($firstUser)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $sharedNik,
            'ktp' => fakePngUpload('ktp1.png', 900, 600),
            'selfie' => fakePngUpload('selfie1.png', 600, 600),
            'client_blur_ktp' => 85.0,
            'client_blur_selfie' => 85.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $this->actingAs($secondUser)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $sharedNik,
            'ktp' => fakePngUpload('ktp2.png', 900, 600),
            'selfie' => fakePngUpload('selfie2.png', 600, 600),
            'client_blur_ktp' => 85.0,
            'client_blur_selfie' => 85.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $secondKyc = KycVerification::where('user_id', $secondUser->id)->latest('id')->first();

    expect($secondKyc)->not->toBeNull()
        ->and($secondKyc->status)->toBe('rejected')
        ->and($secondKyc->verification_method)->toBe('auto')
        ->and($secondKyc->auto_check_notes)->toBe(['Identitas tidak dapat didaftarkan ulang.'])
        ->and($secondUser->fresh()->is_verified)->toBeFalse();
});

test('document endpoint authorizes owner and kyc_view moderator, and forbids strangers or unauthorized moderators', function () {
    $owner = User::factory()->candidate()->create(['is_verified' => false]);
    $stranger = User::factory()->candidate()->create(['is_verified' => true]);

    $this->actingAs($owner)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => adultNik(false, '0077'),
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 82.0,
            'client_blur_selfie' => 82.0,
            'client_watermarked' => true,
            ...passingAiFields(),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $owner->id)->latest('id')->firstOrFail();
    $ktpUrl = route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'ktp']);
    $selfieUrl = route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'selfie']);

    // Owner on web guard
    $ownerResponse = $this->actingAs($owner, 'web')->get($ktpUrl);
    $ownerResponse->assertOk();
    expect($ownerResponse->headers->get('Cache-Control'))
        ->toContain('private')
        ->toContain('no-store');

    // Authorized moderator on admin guard
    $authorizedMod = createModeratorWithPermissions('reviewer_kyc', ['kyc_view']);
    $this->actingAs($authorizedMod, 'admin')->get($selfieUrl)->assertOk();

    // Stranger on web guard -> 403 (ensure previous admin guard session is cleared)
    auth('admin')->logout();
    $this->actingAs($stranger, 'web')->get($ktpUrl)->assertForbidden();

    // Moderator without kyc_view permission -> 403
    $noPermMod = createModeratorWithPermissions('tim_aduan', ['reports']);
    $this->actingAs($noPermMod, 'admin')->get($ktpUrl)->assertForbidden();

    // Sanctioned moderator -> 403
    $sanctionedMod = createModeratorWithPermissions('reviewer_kyc', ['kyc_view']);
    $sanctionedMod->update(['is_blocked' => true]);
    $this->actingAs($sanctionedMod->fresh(), 'admin')->get($ktpUrl)->assertForbidden();

    // Guest -> 403
    auth('web')->logout();
    auth('admin')->logout();
    $this->get($ktpUrl)->assertForbidden();
});

test('ocr extracted KTP data is persisted and rendered on EAAA admin kyc page while nik mismatch routes to manual queue', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Akun Pendaftar',
        'is_verified' => false,
    ]);
    $nik = adultNik(false, '0055');

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $nik,
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 86.0,
            'client_blur_selfie' => 84.0,
            'client_watermarked' => true,
            ...passingAiFields([
                'ai_ocr_score' => 70,
                'ai_ocr_nik_matched' => false,
                'ai_ktp_authentic' => true,
                'ai_ocr_nik' => $nik,
                'ai_ocr_name' => 'MURSYID DANISWARA',
                'ai_ocr_birth' => 'JAKARTA, 03-03-2006',
                'ai_ocr_marital' => 'BELUM KAWIN',
                'ai_ocr_gender' => 'LAKI-LAKI',
            ]),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->firstOrFail();

    expect($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($kyc->ocr_extracted_data)->toMatchArray([
            'nik' => $nik,
            'name' => 'MURSYID DANISWARA',
            'birth' => 'JAKARTA, 03-03-2006',
            'marital' => 'BELUM KAWIN',
            'gender' => 'LAKI-LAKI',
            'nik_matched' => false,
        ]);

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 1)
            ->where('applicants.0.id', $kyc->id)
            ->where('applicants.0.ktp.name', 'MURSYID DANISWARA')
            ->where('applicants.0.ktp.birth', 'JAKARTA, 03-03-2006')
            ->where('applicants.0.ktp.marital', 'BELUM KAWIN')
            ->where('applicants.0.ktp.nikMatch', false));
});

test('resubmitting KYC supersedes older pending records so stale rows vanish from EAAA pending queue', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Rizal Test Resubmit',
        'is_verified' => false,
    ]);

    $stalePending = KycVerification::create([
        'user_id' => $user->id,
        'NIK' => '3273010000015838',
        'ktp_url' => 'kyc/ktp/stale.jpg',
        'selfie_photo_url' => 'kyc/selfie/stale.jpg',
        'status' => 'pending',
        'is_priority' => true,
        'ocr_score' => 90,
        'liveness_score' => 92,
        'face_match_score' => 88,
    ]);

    $newNik = adultNik(false, '0066');

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $newNik,
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 88.0,
            'client_blur_selfie' => 86.0,
            'client_watermarked' => true,
            ...passingAiFields([
                'ai_ocr_nik' => $newNik,
                'ai_ocr_name' => 'RIZAL ASLI KTP',
            ]),
        ])
        ->assertRedirect();

    expect($stalePending->fresh()->status)->toBe('reupload')
        ->and($stalePending->fresh()->is_priority)->toBeFalse()
        ->and($stalePending->fresh()->review_note)->toBe('Digantikan oleh pengajuan verifikasi terbaru.');

    $latest = KycVerification::where('user_id', $user->id)->latest('id')->firstOrFail();
    expect($latest->id)->not->toBe($stalePending->id)
        ->and($latest->status)->toBe('approved');

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 0)
            ->has('approved', 1)
            ->where('approved.0.id', $latest->id)
            ->where('approved.0.ktp.name', 'RIZAL ASLI KTP'));
});

test('plain selfie without visible KTP routes to EAAA manual queue with ktpInSelfie=false', function () {
    $user = User::factory()->candidate()->create([
        'name' => 'Selfie Polos',
        'is_verified' => false,
    ]);
    $nik = adultNik(false, '0088');

    $this->actingAs($user)
        ->post(route('brandykeun.kyc.store'), [
            'nik' => $nik,
            'ktp' => fakePngUpload('ktp.png', 900, 600),
            'selfie' => fakePngUpload('selfie.png', 600, 600),
            'client_blur_ktp' => 88.0,
            'client_blur_selfie' => 86.0,
            'client_watermarked' => true,
            ...passingAiFields([
                'ai_selfie_ktp_detected' => false,
                'ai_ocr_nik' => $nik,
            ]),
        ])
        ->assertRedirect();

    $kyc = KycVerification::where('user_id', $user->id)->latest('id')->firstOrFail();

    expect($kyc->status)->toBe('pending')
        ->and($kyc->verification_method)->toBe('manual')
        ->and($kyc->is_priority)->toBeTrue()
        ->and($user->fresh()->is_verified)->toBeFalse();

    $moderator = createModeratorWithPermissions('reviewer_kyc', ['kyc_view', 'kyc_decide']);

    $this->actingAs($moderator, 'admin')
        ->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 1)
            ->where('applicants.0.id', $kyc->id)
            ->where('applicants.0.selfie.ktpInSelfie', false));
});
