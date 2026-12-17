<?php

namespace App\Services\Brandykeun;

use App\Models\KycVerification;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Schema;

/**
 * Evaluates Indonesian NIK metadata, age eligibility, duplicate identity hashes,
 * and image quality metrics to route KYC submissions between auto-approval,
 * rejection, and manual moderator review.
 */
class KycEvaluatorService
{
    public function hashNik(string $nik): string
    {
        return hash_hmac('sha256', $nik, (string) config('app.key'));
    }

    /**
     * Parse and validate a 16-digit Indonesian NIK (PPKKCC-DDMMYY-XXXX).
     *
     * @return array{birth_date: CarbonImmutable, gender: string, age: int}|null
     */
    public function parseNik(string $nik): ?array
    {
        if (preg_match('/^\d{16}$/', $nik) !== 1) {
            return null;
        }

        $rawDay = (int) substr($nik, 6, 2);
        $month = (int) substr($nik, 8, 2);
        $yy = (int) substr($nik, 10, 2);

        $gender = $rawDay > 40 ? 'female' : 'male';
        $day = $rawDay > 40 ? $rawDay - 40 : $rawDay;

        $now = CarbonImmutable::now('Asia/Jakarta')->startOfDay();
        $currentYy = (int) $now->format('y');
        $year = $yy > $currentYy ? 1900 + $yy : 2000 + $yy;

        if (! checkdate($month, $day, $year)) {
            return null;
        }

        $birthDate = CarbonImmutable::create($year, $month, $day, 0, 0, 0, 'Asia/Jakarta');

        if ($birthDate->greaterThan($now)) {
            return null;
        }

        return [
            'birth_date' => $birthDate,
            'gender' => $gender,
            'age' => (int) $birthDate->diffInYears($now),
        ];
    }

    public function minimumAgeFor(User $user): int
    {
        $roleName = $user->role?->name;

        return in_array($roleName, ['wali', 'guardian'], true) ? 18 : 19;
    }

    /**
     * Evaluate a KYC submission and return routing status, scores, checklist, and notes.
     *
     * @param  array{
     *     ktp_width?: int,
     *     ktp_height?: int,
     *     selfie_width?: int,
     *     selfie_height?: int,
     *     blur_score_ktp?: float,
     *     blur_score_selfie?: float,
     *     ai_ktp_face_detected?: bool|null,
     *     ai_selfie_face_detected?: bool|null,
     *     ai_face_match_score?: float|int|null,
     *     ai_liveness_score?: float|int|null,
     *     ai_ocr_score?: float|int|null,
     *     ai_ocr_nik_matched?: bool|null,
     *     ai_ktp_authentic?: bool|null,
     *     ai_selfie_ktp_detected?: bool|null,
     *     ai_warnings?: list<string>|null,
     * }  $metrics
     * @return array{
     *     status: 'approved'|'pending'|'rejected',
     *     verification_method: 'auto'|'manual',
     *     is_priority: bool,
     *     ocr_score: int,
     *     liveness_score: int,
     *     face_match_score: int|null,
     *     checklist: array<string, bool>|null,
     *     notes: list<string>,
     *     nik_hash: string,
     * }
     */
    public function evaluate(User $user, string $nik, array $metrics): array
    {
        $nikHash = $this->hashNik($nik);
        $parsed = $this->parseNik($nik);

        if ($parsed === null) {
            return $this->rejectedResult(
                $nikHash,
                ['Format NIK 16 digit atau tanggal lahir pada NIK tidak valid.'],
            );
        }

        $dobMismatch = false;
        $age = $parsed['age'];
        $now = CarbonImmutable::now('Asia/Jakarta')->startOfDay();

        if (Schema::hasColumn('users', 'date_of_birth') && ! empty($user->date_of_birth)) {
            $userDob = CarbonImmutable::parse($user->date_of_birth, 'Asia/Jakarta')->startOfDay();
            $age = (int) $userDob->diffInYears($now);
            if (! $userDob->isSameDay($parsed['birth_date'])) {
                $dobMismatch = true;
            }
        }

        $minAge = $this->minimumAgeFor($user);
        if ($age < $minAge) {
            return $this->rejectedResult(
                $nikHash,
                ["Usia belum memenuhi syarat minimal ({$minAge} tahun)."],
            );
        }

        $duplicateExists = KycVerification::query()
            ->where('nik_hash', $nikHash)
            ->where('user_id', '!=', $user->id)
            ->where('status', '!=', 'rejected')
            ->exists();

        if ($duplicateExists) {
            return $this->rejectedResult(
                $nikHash,
                ['Identitas tidak dapat didaftarkan ulang.'],
            );
        }

        $ktpWidth = (int) ($metrics['ktp_width'] ?? 0);
        $ktpHeight = (int) ($metrics['ktp_height'] ?? 0);
        $selfieWidth = (int) ($metrics['selfie_width'] ?? 0);
        $selfieHeight = (int) ($metrics['selfie_height'] ?? 0);
        $blurKtp = max(0.0, min(100.0, (float) ($metrics['blur_score_ktp'] ?? 0.0)));
        $blurSelfie = max(0.0, min(100.0, (float) ($metrics['blur_score_selfie'] ?? 0.0)));

        $rawFaceMatch = $metrics['ai_face_match_score'] ?? null;
        $faceMatchScore = ($rawFaceMatch !== null && $rawFaceMatch !== '')
            ? $this->clampScore((float) $rawFaceMatch)
            : null;

        $hasAiOcrScore = isset($metrics['ai_ocr_score']) && $metrics['ai_ocr_score'] !== '';
        if ($hasAiOcrScore) {
            $ocrScore = $this->clampScore((float) $metrics['ai_ocr_score']);
        } else {
            // Conservative cap (<= 50) when client AI OCR did not run or was not provided.
            $ktpResFactor = ($ktpWidth >= 600 && $ktpHeight >= 400) ? 1.0 : 0.6;
            $ocrScore = (int) min(50, max(0, round($blurKtp * 0.5 * $ktpResFactor)));
        }

        $rawLiveness = $metrics['ai_liveness_score'] ?? null;
        if ($rawLiveness !== null && $rawLiveness !== '') {
            $livenessScore = $this->clampScore((float) $rawLiveness);
        } else {
            // Conservative cap (<= 55) when client AI liveness was not provided.
            $selfieResFactor = ($selfieWidth >= 400 && $selfieHeight >= 400) ? 1.0 : 0.6;
            $livenessScore = (int) min(55, max(0, round($blurSelfie * 0.55 * $selfieResFactor)));
        }

        $ktpFaceDetected = ($metrics['ai_ktp_face_detected'] ?? false) === true;
        $selfieFaceDetected = ($metrics['ai_selfie_face_detected'] ?? false) === true;
        $ktpAuthentic = ($metrics['ai_ktp_authentic'] ?? false) === true;
        $ocrNikMatched = ($metrics['ai_ocr_nik_matched'] ?? false) === true;
        $selfieKtpDetected = ($metrics['ai_selfie_ktp_detected'] ?? false) === true;

        $manualReasons = [];

        if ($blurKtp < 45.0) {
            $manualReasons[] = sprintf('Skor ketajaman foto KTP rendah (%.1f/100); perlu tinjauan moderator.', $blurKtp);
        }
        if ($blurSelfie < 45.0) {
            $manualReasons[] = sprintf('Skor ketajaman foto selfie rendah (%.1f/100); perlu tinjauan moderator.', $blurSelfie);
        }
        if ($ktpWidth < 600 || $ktpHeight < 400) {
            $manualReasons[] = "Resolusi foto KTP di bawah standar ({$ktpWidth}x{$ktpHeight}px, minimal 600x400px).";
        }
        if ($selfieWidth < 400 || $selfieHeight < 400) {
            $manualReasons[] = "Resolusi foto selfie di bawah standar ({$selfieWidth}x{$selfieHeight}px, minimal 400x400px).";
        }
        if ($dobMismatch) {
            $manualReasons[] = 'Tanggal lahir pada profil berbeda dengan tanggal lahir pada NIK; perlu verifikasi manual.';
        }

        if (! array_key_exists('ai_ktp_face_detected', $metrics) || $metrics['ai_ktp_face_detected'] === null) {
            $manualReasons[] = 'Deteksi wajah AI pada foto KTP tidak tersedia; perlu verifikasi manual.';
        } elseif (! $ktpFaceDetected) {
            $manualReasons[] = 'Wajah tidak terdeteksi pada foto KTP (kemungkinan bukan foto e-KTP yang valid).';
        }

        if (! array_key_exists('ai_selfie_face_detected', $metrics) || $metrics['ai_selfie_face_detected'] === null) {
            $manualReasons[] = 'Deteksi wajah AI pada foto selfie tidak tersedia; perlu verifikasi manual.';
        } elseif (! $selfieFaceDetected) {
            $manualReasons[] = 'Wajah tidak terdeteksi pada foto selfie; perlu verifikasi manual.';
        }

        if (! array_key_exists('ai_selfie_ktp_detected', $metrics) || $metrics['ai_selfie_ktp_detected'] === null) {
            $manualReasons[] = 'Deteksi kartu e-KTP pada swafoto tidak tersedia; perlu verifikasi manual.';
        } elseif (! $selfieKtpDetected) {
            $manualReasons[] = 'Kartu e-KTP tidak terdeteksi pada foto swafoto; perlu verifikasi manual moderator.';
        }

        if ($faceMatchScore === null) {
            $manualReasons[] = 'Skor kecocokan wajah AI (face match) tidak tersedia; perlu verifikasi manual.';
        } elseif ($faceMatchScore < 65) {
            $manualReasons[] = "Skor kecocokan wajah AI antara KTP dan selfie rendah ({$faceMatchScore}/100, minimal 65).";
        }

        if (! $hasAiOcrScore) {
            $manualReasons[] = 'Analisis OCR AI pada e-KTP tidak tersedia; perlu verifikasi manual.';
        } elseif ($ocrScore < 60) {
            $manualReasons[] = "Skor pembacaan OCR e-KTP rendah ({$ocrScore}/100, minimal 60).";
        }

        if (! $ktpAuthentic) {
            $manualReasons[] = 'Struktur e-KTP belum terkonfirmasi otomatis oleh OCR AI; perlu verifikasi manual.';
        }
        if (! $ocrNikMatched) {
            $manualReasons[] = 'Nomor NIK belum cocok dengan hasil pindaian OCR e-KTP; perlu verifikasi manual.';
        }

        $sanitizedWarnings = $this->sanitizeWarnings($metrics['ai_warnings'] ?? []);

        if ($manualReasons !== []) {
            return [
                'status' => 'pending',
                'verification_method' => 'manual',
                'is_priority' => true,
                'ocr_score' => $ocrScore,
                'liveness_score' => $livenessScore,
                'face_match_score' => $faceMatchScore,
                'checklist' => null,
                'notes' => array_values(array_unique([...$manualReasons, ...$sanitizedWarnings])),
                'nik_hash' => $nikHash,
            ];
        }

        return [
            'status' => 'approved',
            'verification_method' => 'auto',
            'is_priority' => false,
            'ocr_score' => $ocrScore,
            'liveness_score' => $livenessScore,
            'face_match_score' => $faceMatchScore,
            'checklist' => [
                'ktp' => true,
                'selfie' => true,
                'nik' => true,
                'age' => true,
            ],
            'notes' => array_values(array_unique(['Verifikasi otomatis (AI Biometrik & OCR e-KTP) berhasil.', ...$sanitizedWarnings])),
            'nik_hash' => $nikHash,
        ];
    }

    private function clampScore(float $score): int
    {
        return (int) max(0, min(100, round($score)));
    }

    /**
     * @return list<string>
     */
    private function sanitizeWarnings(mixed $warnings): array
    {
        if (! is_array($warnings)) {
            return [];
        }

        $cleaned = [];
        foreach ($warnings as $warning) {
            if (! is_string($warning) && ! is_numeric($warning)) {
                continue;
            }

            $text = trim(strip_tags((string) $warning));
            if ($text === '') {
                continue;
            }

            if (mb_strlen($text) > 255) {
                $text = mb_substr($text, 0, 255);
            }

            $cleaned[] = $text;
        }

        return array_values(array_unique($cleaned));
    }

    /**
     * @param  list<string>  $notes
     * @return array{
     *     status: 'rejected',
     *     verification_method: 'auto',
     *     is_priority: false,
     *     ocr_score: int,
     *     liveness_score: int,
     *     face_match_score: null,
     *     checklist: null,
     *     notes: list<string>,
     *     nik_hash: string,
     * }
     */
    private function rejectedResult(string $nikHash, array $notes): array
    {
        return [
            'status' => 'rejected',
            'verification_method' => 'auto',
            'is_priority' => false,
            'ocr_score' => 0,
            'liveness_score' => 0,
            'face_match_score' => null,
            'checklist' => null,
            'notes' => $notes,
            'nik_hash' => $nikHash,
        ];
    }
}
