<?php

namespace Database\Seeders;

use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Database\Seeder;

class TaarufDummySeeder extends Seeder
{
    public function run(): void
    {
        $sender = User::first() ?? User::factory()->create([
            'name' => 'Calon Pengaju',
            'email' => 'pengaju@example.com',
        ]);

        $receiver = User::where('id', '!=', $sender->id)->first() ?? User::factory()->create([
            'name' => 'Calon Penerima',
            'email' => 'penerima@example.com',
        ]);

        $interest = Interest::create([
            'sender_id' => $sender->id,
            'receiver_id' => $receiver->id,
            'status' => 'LANJUT',
            'current_stage' => 4,
            'sender_approved_at' => now(),
            'receiver_approved_at' => now(),
            'sender_guardian_approved_at' => now(),
            'receiver_guardian_approved_at' => now(),
            'stage4_sender_approved_at' => now(),
        ]);

        ChatRoom::firstOrCreate(
            ['interest_id' => $interest->id],
            ['status' => 'unlocked']
        );

        $this->command?->info("Dummy Taaruf dibuat: /taaruf/{$interest->id} (login sebagai {$sender->email})");
    }
}
