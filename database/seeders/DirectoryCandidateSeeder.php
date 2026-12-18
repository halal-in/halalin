<?php

namespace Database\Seeders;

use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Directory\ParticipantDirectoryEligibility;
use App\Models\CvPublication;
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

        $reviewer = User::where('email', 'hasan@zawjan.id')->sole();
        $candidateRole = Role::where('name', 'candidate')->sole();

        // Buat akun peserta yang sudah terverifikasi KYC dan siap tampil di direktori.
        $maritalStatus = CvPublicationContentValidator::fields()['maritalStatus']['options'][0];
        $candidates = [
            ['name' => 'Ahmad Fauzi', 'email' => 'ahmad@example.com', 'location' => 'Jakarta', 'gender' => 'male'],
            ['name' => 'Fatimah Zahra', 'email' => 'fatimah@example.com', 'location' => 'Bandung', 'gender' => 'female'],
            ['name' => 'Umar Faruq', 'email' => 'umar@example.com', 'location' => 'Surabaya', 'gender' => 'male'],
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
                'is_blocked' => false,
            ]);

            DB::table('kyc_verifications')->insert([
                'user_id' => $user->id,
                'NIK' => '320101010101000'.($index + 1),
                'ktp_url' => 'kyc/ktp-dummy.jpg',
                'selfie_photo_url' => 'kyc/selfie-dummy.jpg',
                'status' => 'approved',
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now()->subMinute(),
                'test_gender' => $data['gender'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            CvPublication::create([
                'user_id' => $user->id,
                'publication_version' => 1,
                'published_at' => now(),
                'snapshot' => [
                    'profile' => [
                        'displayName' => $user->name,
                        'city' => $user->location,
                    ],
                    'answers' => [
                        'education' => 'S1',
                        'maritalStatus' => $maritalStatus,
                    ],
                    'authorized_visibility' => [
                        'displayName' => 'catalog',
                        'city' => 'catalog',
                        'education' => 'catalog',
                        'maritalStatus' => 'catalog',
                    ],
                ],
            ]);
        }
    }
}
