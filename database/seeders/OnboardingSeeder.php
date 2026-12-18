<?php

namespace Database\Seeders;

use App\Models\User;
use Database\Seeders\Concerns\SeedsDemoData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * One account stopped at each onboarding step, to exercise the fallbacks.
 * Unfinished profile fields are empty strings, not NULL. Password: password
 */
class OnboardingSeeder extends Seeder
{
    use SeedsDemoData;

    public function run(): void
    {
        $this->call(ModeratorSeeder::class);

        DB::transaction(function () {
            $unfinished = ['phone_number' => '', 'location' => '', 'is_verified' => false];
            $this->stopped('profil', 'candidate', 'Akun Profil Belum Lengkap', 'male', '01', $unfinished);
            $this->stopped('kyc', 'candidate', 'Akun Belum Verifikasi', 'female', '02', ['is_verified' => false]);

            $waiting = $this->stopped('menunggu', 'candidate', 'Akun Menunggu Tinjauan', 'male', '03', ['is_verified' => false]);
            $this->identity($waiting, 'pending');

            $draft = $this->stopped('draf', 'candidate', 'Akun CV Draf', 'female', '04');
            $this->identity($draft);
            $this->photo($draft);
            $this->cv($draft, $this->answers('Penulis', 'Bandung'), publish: false);

            $this->stopped('wali.baru', 'guardian', 'Wali Profil Belum Lengkap', 'male', '05', $unfinished);
        });
    }

    /** @param  array<string, mixed>  $overrides */
    private function stopped(string $slug, string $role, string $name, string $gender, string $sequence, array $overrides = []): User
    {
        $user = $this->account("{$slug}@onboarding.test", $role, [
            'name' => $name,
            'gender' => $gender,
            'age' => $role === 'guardian' ? 50 : 25,
            'location' => 'Bandung',
            'occupation' => 'Belum bekerja',
            'phone_number' => "0815000000{$sequence}",
            ...$overrides,
        ]);
        $this->consents($user);

        return $user;
    }
}
