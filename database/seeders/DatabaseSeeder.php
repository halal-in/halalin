<?php

namespace Database\Seeders;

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
        $this->call([
            ZawjanSeeder::class,
            ModeratorSeeder::class,
            ModerationSeeder::class,
            DirectorySeeder::class,
            TaarufStageSeeder::class,
            OnboardingSeeder::class,
        ]);
    }
}
