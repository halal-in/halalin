<?php

namespace Database\Seeders;

use App\Models\CvPublication;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        $adminRole = Role::firstOrCreate([
            'name' => 'admin',
        ]);

        $this->call([
            HalalinSeeder::class,
        ]);

        User::factory()->create([
            'role_id' => $adminRole->getKey(),
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone_number' => '081122334455',
            'is_verified' => true,
            'age' => 17,
            'location' => 'GENTAR',
            'is_blocked' => false,
        ]);

        // Panel Moderator: roles, permission matrix, demo moderators & data.
        $this->call(AdminPanelSeeder::class);

        // Pastikan semua peserta terverifikasi dari seeder memiliki CV terpublikasi untuk direktori.
        User::query()
            ->participants()
            ->whereNotNull('email_verified_at')
            ->each(function (User $user): void {
                CvPublication::firstOrCreate(
                    ['user_id' => $user->id],
                    [
                        'publication_version' => 1,
                        'published_at' => now(),
                        'snapshot' => [
                            'profile' => [
                                'displayName' => $user->name,
                                'city' => $user->location ?? 'Jakarta',
                            ],
                            'answers' => [
                                'education' => 'S1',
                            ],
                            'authorized_visibility' => [
                                'displayName' => 'catalog',
                                'city' => 'catalog',
                                'education' => 'catalog',
                            ],
                        ],
                    ]
                );
            });
    }
}
