<?php

namespace Database\Seeders;

use App\Actions\Cv\CvPublicationLifecycle;
use App\Domain\Cv\TestCvPublicationAuthority;
use App\Domain\Directory\ParticipantDirectoryEligibility;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DirectoryCandidateSeeder extends Seeder
{
    public function run(ParticipantDirectoryEligibility $directory): void
    {
        if (! $directory->isAvailable()) {
            return;
        }

        DB::transaction(fn () => $this->seedCandidates());
    }

    private function seedCandidates(): void
    {
        $reviewer = User::where('email', 'hasan@zawjan.id')->sole();
        $candidateRole = Role::where('name', 'candidate')->sole();

        $candidates = [
            ['name' => 'Ahmad Fauzi', 'email' => 'ahmad@example.com', 'location' => 'Jakarta', 'occupation' => 'Arsitek', 'gender' => 'male'],
            ['name' => 'Fatimah Zahra', 'email' => 'fatimah@example.com', 'location' => 'Bandung', 'occupation' => 'Guru', 'gender' => 'female'],
            ['name' => 'Umar Faruq', 'email' => 'umar@example.com', 'location' => 'Surabaya', 'occupation' => 'Apoteker', 'gender' => 'male'],
        ];

        foreach ($candidates as $index => $data) {
            $user = User::factory()->create([
                'role_id' => $candidateRole->getKey(),
                'name' => $data['name'],
                'email' => $data['email'],
                'phone_number' => '08140000000'.($index + 1),
                'email_verified_at' => now(),
                'is_verified' => true,
                'age' => 24 + $index,
                'date_of_birth' => User::ageCalendarDate()->subYearsNoOverflow(24 + $index)->toDateString(),
                'location' => $data['location'],
                'gender' => $data['gender'],
                'is_blocked' => false,
            ]);

            $user->kycVerifications()->create([
                'NIK' => 'TEST'.bin2hex(random_bytes(6)),
                'ktp_url' => 'synthetic',
                'selfie_photo_url' => 'synthetic',
                'status' => 'approved',
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now(),
                'test_gender' => $data['gender'],
            ]);

            $draft = $user->cvDraft()->create([
                'lock_version' => 1,
                'answers' => [
                    'maritalStatus' => 'Belum pernah menikah',
                    'education' => 'Sarjana',
                    'occupation' => $data['occupation'],
                    'about' => 'Saya tinggal di '.$user->location.' dan senang membaca.',
                    'readiness' => 'Saya siap membahas rencana pernikahan bersama keluarga.',
                    'criteria' => 'Saya mencari pasangan yang terbuka dalam berkomunikasi.',
                    'relocation' => 'Didiskusikan bersama',
                ],
            ]);

            $authority = new TestCvPublicationAuthority([
                'displayName' => $user->name,
                'city' => $user->location,
            ]);
            (new CvPublicationLifecycle($authority))->publish($user, $draft->lock_version, null);
        }
    }
}
