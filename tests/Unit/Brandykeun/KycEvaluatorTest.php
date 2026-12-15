<?php

use App\Models\KycVerification;
use App\Models\Role;
use App\Models\User;
use App\Services\Brandykeun\KycEvaluatorService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

function makeNikForDate(CarbonImmutable $date, bool $female = false, string $suffix = '0001'): string
{
    $day = (int) $date->format('d') + ($female ? 40 : 0);

    return sprintf('320101%02d%s%s%s', $day, $date->format('m'), $date->format('y'), $suffix);
}

function passingMetrics(array $overrides = []): array
{
    return array_merge([
        'ktp_width' => 1024,
        'ktp_height' => 640,
        'selfie_width' => 720,
        'selfie_height' => 720,
        'blur_score_ktp' => 78.5,
        'blur_score_selfie' => 82.0,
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

function sharpOnlyMetrics(): array
{
    return [
        'ktp_width' => 1024,
        'ktp_height' => 640,
        'selfie_width' => 720,
        'selfie_height' => 720,
        'blur_score_ktp' => 78.5,
        'blur_score_selfie' => 82.0,
    ];
}

test('hashNik produces deterministic 64-char hmac sha256 digest', function () {
    $evaluator = new KycEvaluatorService;
    $nik = '3201011505980001';

    $hash1 = $evaluator->hashNik($nik);
    $hash2 = $evaluator->hashNik($nik);

    expect($hash1)->toBe($hash2)
        ->and(strlen($hash1))->toBe(64)
        ->and($hash1)->not->toBe($evaluator->hashNik('3201011505980002'));
});

test('parseNik parses male and female DD+40 formats and century boundaries', function () {
    $evaluator = new KycEvaluatorService;

    $maleParsed = $evaluator->parseNik('3201011505980001');
    expect($maleParsed)->not->toBeNull()
        ->and($maleParsed['gender'])->toBe('male')
        ->and($maleParsed['birth_date']->format('Y-m-d'))->toBe('1998-05-15');

    $femaleParsed = $evaluator->parseNik('3201015505980001');
    expect($femaleParsed)->not->toBeNull()
        ->and($femaleParsed['gender'])->toBe('female')
        ->and($femaleParsed['birth_date']->format('Y-m-d'))->toBe('1998-05-15');

    $millennialDob = CarbonImmutable::now('Asia/Jakarta')->subYears(22)->startOfDay();
    $millennialNik = makeNikForDate($millennialDob, false);
    $millennialParsed = $evaluator->parseNik($millennialNik);

    expect($millennialParsed)->not->toBeNull()
        ->and($millennialParsed['birth_date']->format('Y-m-d'))->toBe($millennialDob->format('Y-m-d'))
        ->and($millennialParsed['age'])->toBe(22);
});

test('parseNik returns null for invalid length or impossible calendar dates', function (string $invalidNik) {
    $evaluator = new KycEvaluatorService;

    expect($evaluator->parseNik($invalidNik))->toBeNull();
})->with([
    'too short' => ['320101150598001'],
    'non numeric' => ['320101150598000A'],
    'feb 31' => ['3201013102980001'],
    'day zero' => ['3201010005980001'],
    'day 40 boundary' => ['3201014005980001'],
    'female day 32' => ['3201017205980001'],
    'month 13' => ['3201011513980001'],
]);

test('minimumAgeFor returns 18 for guardian or wali and 19 for candidate', function () {
    $evaluator = new KycEvaluatorService;

    $candidate = User::factory()->candidate()->create();
    $guardian = User::factory()->guardian()->create();
    $waliRole = Role::firstOrCreate(['name' => 'wali']);
    $wali = User::factory()->create(['role_id' => $waliRole->id]);

    expect($evaluator->minimumAgeFor($candidate))->toBe(19)
        ->and($evaluator->minimumAgeFor($guardian))->toBe(18)
        ->and($evaluator->minimumAgeFor($wali))->toBe(18);
});

test('evaluate rejects invalid NIK automatically', function () {
    $evaluator = new KycEvaluatorService;
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, '3201013102980001', passingMetrics());

    expect($result['status'])->toBe('rejected')
        ->and($result['verification_method'])->toBe('auto')
        ->and($result['notes'])->toContain('Format NIK 16 digit atau tanggal lahir pada NIK tidak valid.');
});

test('evaluate rejects underage candidate below 19 (T01) but accepts 18yo guardian', function () {
    $evaluator = new KycEvaluatorService;
    $dob18 = CarbonImmutable::now('Asia/Jakarta')->subYears(18)->subDay();
    $nik18 = makeNikForDate($dob18, false);

    $candidate = User::factory()->candidate()->create(['is_verified' => false]);
    $candidateResult = $evaluator->evaluate($candidate, $nik18, passingMetrics());

    expect($candidateResult['status'])->toBe('rejected')
        ->and($candidateResult['verification_method'])->toBe('auto')
        ->and($candidateResult['notes'][0])->toContain('19 tahun');

    $guardian = User::factory()->guardian()->create(['is_verified' => false]);
    $guardianResult = $evaluator->evaluate($guardian, $nik18, passingMetrics());

    expect($guardianResult['status'])->toBe('approved')
        ->and($guardianResult['verification_method'])->toBe('auto');
});

test('evaluate rejects duplicate nik_hash from active user with neutral message (T04)', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, true);

    $owner = User::factory()->candidate()->create();
    KycVerification::create([
        'user_id' => $owner->id,
        'NIK' => $nik,
        'ktp_url' => 'kyc/1/ktp.jpg',
        'selfie_photo_url' => 'kyc/1/selfie.jpg',
        'status' => 'approved',
        'nik_hash' => $evaluator->hashNik($nik),
    ]);

    $otherUser = User::factory()->candidate()->create(['is_verified' => false]);
    $result = $evaluator->evaluate($otherUser, $nik, passingMetrics());

    expect($result['status'])->toBe('rejected')
        ->and($result['verification_method'])->toBe('auto')
        ->and($result['notes'])->toBe(['Identitas tidak dapat didaftarkan ulang.']);
});

test('evaluate allows nik_hash if existing record from another user was rejected', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, false);

    $rejectedUser = User::factory()->candidate()->create();
    KycVerification::create([
        'user_id' => $rejectedUser->id,
        'NIK' => $nik,
        'ktp_url' => 'kyc/1/ktp.jpg',
        'selfie_photo_url' => 'kyc/1/selfie.jpg',
        'status' => 'rejected',
        'nik_hash' => $evaluator->hashNik($nik),
    ]);

    $newUser = User::factory()->candidate()->create(['is_verified' => false]);
    $result = $evaluator->evaluate($newUser, $nik, passingMetrics());

    expect($result['status'])->toBe('approved')
        ->and($result['verification_method'])->toBe('auto');
});

test('evaluate routes blurry or low-resolution uploads to manual priority queue', function (array $overrideMetrics) {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(24)->subDay();
    $nik = makeNikForDate($dob, false);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics($overrideMetrics));

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['notes'])->not->toBeEmpty();
})->with([
    'blurry ktp' => [['blur_score_ktp' => 30.0]],
    'blurry selfie' => [['blur_score_selfie' => 44.9]],
    'low-res ktp width' => [['ktp_width' => 599, 'ktp_height' => 450]],
    'low-res ktp height' => [['ktp_width' => 800, 'ktp_height' => 399]],
    'low-res selfie' => [['selfie_width' => 320, 'selfie_height' => 320]],
]);

test('evaluate auto-approves sharp valid adult submission with passing AI signals and full checklist', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(26)->subDay();
    $nik = makeNikForDate($dob, true);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics());

    expect($result['status'])->toBe('approved')
        ->and($result['verification_method'])->toBe('auto')
        ->and($result['is_priority'])->toBeFalse()
        ->and($result['face_match_score'])->toBe(84)
        ->and($result['ocr_score'])->toBeGreaterThanOrEqual(60)
        ->and($result['liveness_score'])->toBeGreaterThanOrEqual(70)
        ->and($result['checklist'])->toBe([
            'ktp' => true,
            'selfie' => true,
            'nik' => true,
            'age' => true,
        ])
        ->and($result['notes'])->not->toBeEmpty();
});

test('evaluate routes sharp non-KTP or cat photo without face and low OCR to manual priority queue', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(26)->subDay();
    $nik = makeNikForDate($dob, false);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics([
        'ai_ktp_face_detected' => false,
        'ai_ocr_score' => 12,
        'ai_ktp_authentic' => false,
        'ai_ocr_nik_matched' => false,
    ]));

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['notes'])->not->toBeEmpty();
});

test('evaluate routes submission with low face match score to manual priority queue', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, true);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics([
        'ai_ktp_face_detected' => true,
        'ai_selfie_face_detected' => true,
        'ai_face_match_score' => 38,
        'ai_ocr_score' => 85,
        'ai_ktp_authentic' => true,
    ]));

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['face_match_score'])->toBe(38)
        ->and($result['notes'])->not->toBeEmpty();
});

test('evaluate safely routes submission missing AI signals to manual priority queue', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, false);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, sharpOnlyMetrics());

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['face_match_score'])->toBeNull()
        ->and($result['notes'])->not->toBeEmpty();
});

test('evaluate never auto-approves when ai_ocr_nik_matched is false even if ktp looks authentic', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, false);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics([
        'ai_ktp_authentic' => true,
        'ai_ocr_nik_matched' => false,
        'ai_ocr_score' => 70,
    ]));

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['notes'])->toContain('Nomor NIK belum cocok dengan hasil pindaian OCR e-KTP; perlu verifikasi manual.')
        ->and($result['notes'])->not->toContain('Verifikasi otomatis (AI Biometrik & OCR e-KTP) berhasil.');
});

test('evaluate routes plain selfie without held KTP card to manual priority queue even with high face match', function () {
    $evaluator = new KycEvaluatorService;
    $dob = CarbonImmutable::now('Asia/Jakarta')->subYears(25)->subDay();
    $nik = makeNikForDate($dob, false);
    $user = User::factory()->candidate()->create(['is_verified' => false]);

    $result = $evaluator->evaluate($user, $nik, passingMetrics([
        'ai_selfie_ktp_detected' => false,
    ]));

    expect($result['status'])->toBe('pending')
        ->and($result['verification_method'])->toBe('manual')
        ->and($result['is_priority'])->toBeTrue()
        ->and($result['notes'])->toContain('Kartu e-KTP tidak terdeteksi pada foto swafoto; perlu verifikasi manual moderator.')
        ->and($result['notes'])->not->toContain('Verifikasi otomatis (AI Biometrik & OCR e-KTP) berhasil.');
});
