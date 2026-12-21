<?php

namespace Database\Seeders\Concerns;

use App\Actions\Cv\CvPublicationLifecycle;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Models\CvPublication;
use App\Models\KycVerification;
use App\Models\Role;
use App\Models\User;
use App\Services\Brandykeun\KycEvaluatorService;
use App\Support\RegistrationPolicies;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/**
 * Shared builders so every demo account is complete. Columns that record an
 * event (suspension, withdrawal, revocation, 2FA, ...) stay empty on purpose
 * until that event is part of the scenario.
 */
trait SeedsDemoData
{
    private const PLACEHOLDER_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    /** Existing accounts are returned untouched, so seeding twice is safe. */
    protected function account(string $email, string $role, array $data): User
    {
        return User::firstOrCreate(['email' => $email], [
            'role_id' => Role::firstOrCreate(['name' => $role])->getKey(),
            'password' => Hash::make('password'),
            'email_verified_at' => now(),
            'date_of_birth' => User::ageCalendarDate()->subYearsNoOverflow((int) $data['age'])->toDateString(),
            'is_verified' => true,
            'is_blocked' => false,
            'warning_count' => 0,
            ...$data,
            'age' => (string) $data['age'],
        ]);
    }

    protected function moderator(string $email = 'hasan@zawjan.id'): User
    {
        return User::where('email', $email)->sole();
    }

    protected function placeholderFile(string $path): string
    {
        if (! Storage::disk('local')->exists($path)) {
            Storage::disk('local')->put($path, base64_decode(self::PLACEHOLDER_PNG));
        }

        return $path;
    }

    /** A final approval by default; pass 'pending' or 'reupload' for the review queue. */
    protected function identity(User $user, string $status = 'approved', array $attributes = []): KycVerification
    {
        $reviewed = $status !== 'pending';
        $nik = '3273'.str_pad((string) $user->getKey(), 12, '0', STR_PAD_LEFT);
        $passed = $status === 'approved';

        return KycVerification::firstOrCreate(['user_id' => $user->getKey()], [
            'NIK' => $nik,
            'nik_hash' => app(KycEvaluatorService::class)->hashNik($nik),
            'ktp_url' => $this->placeholderFile("kyc/seed/{$user->getKey()}-ktp.png"),
            'selfie_photo_url' => $this->placeholderFile("kyc/seed/{$user->getKey()}-selfie.png"),
            'status' => $status,
            'is_priority' => false,
            'ocr_score' => 94,
            'liveness_score' => 95,
            'face_match_score' => 93,
            'blur_score_ktp' => 88.0,
            'blur_score_selfie' => 90.0,
            'checklist' => ['ktp' => $passed, 'selfie' => $passed, 'nik' => $passed, 'age' => true],
            'verification_method' => 'manual',
            'auto_check_notes' => ['Data contoh dari seeder.'],
            'ocr_extracted_data' => [
                'nik' => $nik,
                'name' => $user->name,
                'location' => $user->location,
                'nik_matched' => true,
            ],
            'watermarked_at' => now(),
            'reviewed_by' => $reviewed ? $this->moderator()->getKey() : null,
            'reviewed_at' => $reviewed ? now() : null,
            'review_note' => match ($status) {
                'approved' => 'Dokumen sesuai.',
                'pending' => null,
                default => 'Foto KTP buram, diminta unggah ulang dokumen.',
            },
            ...$attributes,
        ]);
    }

    protected function photo(User $user): int
    {
        $path = $this->placeholderFile("private-photos/{$user->getKey()}/seed.png");

        return (int) $user->userPhotos()->firstOrCreate(['storage_path' => $path], [
            'photo_url' => $path,
            'mime_type' => 'image/png',
            'is_primary' => true,
        ])->getKey();
    }

    protected function consents(User $user): void
    {
        $policies = RegistrationPolicies::available() ? RegistrationPolicies::current() : [];

        foreach (array_keys(RegistrationPolicies::DOCUMENTS) as $identifier) {
            $user->policyConsents()->firstOrCreate([
                'policy_identifier' => $identifier,
                'policy_version' => $policies[$identifier]['version'] ?? RegistrationPolicies::PLACEHOLDER_VERSION,
            ], ['accepted_at' => now()]);
        }
    }

    /**
     * Every CV field filled. $education may be "Lainnya: <name>".
     *
     * @return array<string, string>
     */
    protected function answers(string $occupation, string $city, string $education = 'Sarjana', string $maritalStatus = 'Belum pernah menikah', array $overrides = []): array
    {
        [$level, $other] = array_pad(explode(': ', $education, 2), 2, null);

        // Published answers must meet the minimum lengths in config/taaruf_cv.php.
        if (mb_strlen($occupation) < 10) {
            $occupation .= ' profesional';
        }

        return array_filter([
            'maritalStatus' => $maritalStatus,
            'education' => $level,
            'educationOther' => $other,
            'occupation' => $occupation,
            'about' => "Saya bekerja sebagai {$occupation} dan tinggal di {$city}. Saya senang belajar hal baru bersama keluarga.",
            'hobbies' => 'Membaca, bersepeda, dan mengikuti kajian.',
            'readiness' => 'Saya siap membahas rencana pernikahan bersama keluarga.',
            'timeline' => '6–12 bulan',
            'criteria' => 'Terbuka dalam berkomunikasi, menjaga ibadah, dan dekat dengan keluarga.',
            'relocation' => 'Didiskusikan bersama',
            'values' => 'Kejujuran, tanggung jawab, dan saling menghormati.',
            'communication' => 'Langsung dan santun, terutama saat membahas masalah.',
            ...$overrides,
        ], fn (?string $value): bool => $value !== null);
    }

    /** Publishing needs the team-testing flags; without them the CV stays a draft. */
    protected function cv(User $user, array $answers, bool $publish = true): void
    {
        $user->forceFill(['occupation' => $answers['occupation']])->save();
        $draft = $user->cvDraft()->firstOrCreate([], ['lock_version' => 1, 'answers' => $answers]);

        if (! $publish || ! TestCvPublicationAuthority::enabled()
            || CvPublication::whereBelongsTo($user, 'user')->exists()) {
            return;
        }

        $authority = new TestCvPublicationAuthority(['displayName' => $user->name, 'city' => $user->location]);
        (new CvPublicationLifecycle($authority))->publish($user, $draft->lock_version, null);
    }
}
