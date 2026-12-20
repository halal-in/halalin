<?php

namespace Database\Seeders;

use App\Domain\Directory\ParticipantDirectoryEligibility;
use Database\Seeders\Concerns\SeedsDemoData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Free candidates for the catalog, its filters and its pagination. */
class DirectorySeeder extends Seeder
{
    use SeedsDemoData;

    /** [email, name, gender, age, city, occupation, education, marital status] */
    private const CANDIDATES = [
        ['ahmad', 'Ahmad Fauzi', 'male', 24, 'Jakarta', 'Arsitek', 'Sarjana', 'Belum pernah menikah'],
        ['fatimah', 'Fatimah Zahra', 'female', 25, 'Bandung', 'Guru', 'Sarjana', 'Belum pernah menikah'],
        ['umar', 'Umar Faruq', 'male', 26, 'Surabaya', 'Apoteker', 'Sarjana', 'Belum pernah menikah'],
        ['hasna', 'Hasna Nabilah', 'female', 23, 'Yogyakarta', 'Perawat', 'Diploma', 'Belum pernah menikah'],
        ['ridho', 'Ridho Alamsyah', 'male', 34, 'Semarang', 'Dosen', 'Doktor', 'Cerai hidup'],
        ['khaira', 'Khaira Ummah', 'female', 29, 'Depok', 'Peneliti', 'Magister', 'Cerai mati'],
        ['naufal', 'Naufal Hakim', 'male', 22, 'Malang', 'Barista', 'SMA/sederajat', 'Belum pernah menikah'],
        ['syifa', 'Syifa Aulia', 'female', 27, 'Bogor', 'Pengajar Tahfidz', 'Lainnya: Pondok pesantren', 'Belum pernah menikah'],
    ];

    public function run(ParticipantDirectoryEligibility $directory): void
    {
        // The catalog only exists while team testing is enabled.
        if (! $directory->isAvailable()) {
            return;
        }

        $this->call(ModeratorSeeder::class);

        DB::transaction(function () {
            foreach (self::CANDIDATES as $i => [$slug, $name, $gender, $age, $city, $occupation, $education, $marital]) {
                $user = $this->account("{$slug}@example.com", 'candidate', [
                    'name' => $name,
                    'gender' => $gender,
                    'age' => $age,
                    'location' => $city,
                    'occupation' => $occupation,
                    'phone_number' => '0814000000'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT),
                ]);
                $this->identity($user);
                $this->photo($user);
                $this->consents($user);
                $this->cv($user, $this->answers($occupation, $city, $education, $marital));
            }
        });
    }
}
