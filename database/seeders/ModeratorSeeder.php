<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\Concerns\SeedsDemoData;
use Illuminate\Database\Seeder;
use RuntimeException;

/** Role reference data and the demo moderators. Safe to run again. */
class ModeratorSeeder extends Seeder
{
    use SeedsDemoData;

    private const MODERATORS = [
        ['sari@zawjan.id', 'Sari Hidayah', 'female', 33, 'Bandung'],
        ['ridwan@zawjan.id', 'Ust. Ridwan M.A.', 'male', 41, 'Depok'],
        ['hasan@zawjan.id', 'Hasan Basri', 'male', 38, 'Bandung'],
        ['lina@zawjan.id', 'Lina Fauziah', 'female', 30, 'Bogor'],
    ];

    private const ROLES = [
        'candidate' => ['Peserta', 'PESERTA', 'Proses ta’aruf milik sendiri', 'Calon peserta yang menjalani ta’aruf.', false],
        'guardian' => ['Wali', 'WALI', 'Peserta yang didampingi', 'Wali atau Pendamping bagi peserta.', false],
        'moderator' => ['Moderator', 'MODERATOR', 'Seluruh modul panel', 'Meninjau KYC dan laporan, menangani sanksi, serta memantau aktivitas panel.', true],
    ];

    public function run(): void
    {
        foreach (self::ROLES as $name => [$label, $tier, $scope, $description, $moderator]) {
            Role::updateOrCreate(['name' => $name], [
                'label' => $label,
                'tier' => $tier,
                'scope' => $scope,
                'description' => $description,
                'is_moderator' => $moderator,
            ]);
        }

        foreach (self::MODERATORS as $i => [$email, $name, $gender, $age, $city]) {
            $user = $this->account($email, 'moderator', [
                'name' => $name,
                'gender' => $gender,
                'age' => $age,
                'location' => $city,
                'phone_number' => '081100000'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
                'occupation' => 'Moderator',
            ]);

            if (! User::whereKey($user->getKey())->firstOrFail()->isModerator()) {
                throw new RuntimeException("Cannot seed moderator over existing account: {$email}");
            }
        }
    }
}
