<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class HalalinSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $now = now();
        $password = Hash::make('password'); // Password semua akun dummy: password

        // 1. ROLES
        DB::table('roles')->insertOrIgnore([
            ['id' => 1, 'name' => 'admin', 'created_at' => $now, 'updated_at' => $now],
            ['id' => 2, 'name' => 'candidate', 'created_at' => $now, 'updated_at' => $now],
            ['id' => 3, 'name' => 'guardian', 'created_at' => $now, 'updated_at' => $now],
        ]);

        // 2. USERS (Admin + 2 Pasangan Testing = 9 User)
        DB::table('users')->insertOrIgnore([
            // Admin
            [
                'id' => 1,
                'role_id' => 1,
                'name' => 'Admin Halalin',
                'email' => 'admin@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081100000001',
                'is_verified' => 1,
                'age' => '30',
                'location' => 'Bandung',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],

            // === CASE 1: TAHAP 2 (WALI AKTIF CHAT, CALON HANYA BACA) ===
            [
                'id' => 2,
                'role_id' => 2,
                'name' => 'Akh Zayd',
                'email' => 'zayd@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000002',
                'is_verified' => 1,
                'age' => '26',
                'location' => 'Jakarta Selatan',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 3,
                'role_id' => 2,
                'name' => 'Ukh Khadijah',
                'email' => 'khadijah@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000003',
                'is_verified' => 1,
                'age' => '24',
                'location' => 'Depok',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 4,
                'role_id' => 3,
                'name' => 'Bpk. Sulaiman (Wali Zayd)',
                'email' => 'wali.zayd@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000004',
                'is_verified' => 1,
                'age' => '54',
                'location' => 'Jakarta Selatan',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 5,
                'role_id' => 3,
                'name' => 'Bpk. Ibrahim (Wali Khadijah)',
                'email' => 'wali.khadijah@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000005',
                'is_verified' => 1,
                'age' => '52',
                'location' => 'Depok',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],

            // === CASE 2: TAHAP 3 (CALON AKTIF CHAT, WALI MENYIMAK/READ-ONLY) ===
            [
                'id' => 6,
                'role_id' => 2,
                'name' => 'Akh Umar',
                'email' => 'umar@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000006',
                'is_verified' => 1,
                'age' => '27',
                'location' => 'Bandung',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 7,
                'role_id' => 2,
                'name' => 'Ukh Fathimah A.',
                'email' => 'fathimah@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000007',
                'is_verified' => 1,
                'age' => '25',
                'location' => 'Cimahi',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 8,
                'role_id' => 3,
                'name' => 'Bpk. Hendra',
                'email' => 'wali.umar@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000008',
                'is_verified' => 1,
                'age' => '55',
                'location' => 'Bandung',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'id' => 9,
                'role_id' => 3,
                'name' => 'Bpk. Ahmad',
                'email' => 'wali.fathimah@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => '081200000009',
                'is_verified' => 1,
                'age' => '53',
                'location' => 'Cimahi',
                'is_blocked' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);

        // 3. GUARDIANS (Relasi Wali -> Calon)
        DB::table('guardians')->insert([
            ['id' => 1, 'user_id' => 4, 'ward_user_id' => 2, 'created_at' => $now, 'updated_at' => $now],
            ['id' => 2, 'user_id' => 5, 'ward_user_id' => 3, 'created_at' => $now, 'updated_at' => $now],
            ['id' => 3, 'user_id' => 8, 'ward_user_id' => 6, 'created_at' => $now, 'updated_at' => $now],
            ['id' => 4, 'user_id' => 9, 'ward_user_id' => 7, 'created_at' => $now, 'updated_at' => $now],
        ]);

        // 4. KYC VERIFICATIONS & USER PHOTOS
        foreach (range(2, 9) as $userId) {
            DB::table('kyc_verifications')->insert([
                'user_id' => $userId,
                'NIK' => '320400000000000' . $userId,
                'ktp_url' => "https://placehold.co/600x400?text=KTP+User+{$userId}",
                'selfie_photo_url' => "https://placehold.co/400x400?text=Selfie+User+{$userId}",
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('user_photos')->insert([
                'user_id' => $userId,
                'photo_url' => "https://placehold.co/400x500?text=Profile+User+{$userId}",
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // 5. INTERESTS (2 Case Taaruf)
        DB::table('interests')->insert([
            // Case 1: Tahap 2 (4 pihak sudah approve tahap 1, wali sedang berdiskusi)
            [
                'id' => 1,
                'sender_id' => 2,   // Zayd
                'receiver_id' => 3, // Khadijah
                'status' => 'LANJUT',
                'current_stage' => 2,
                'sender_approved_at' => $now->copy()->subDays(2),
                'receiver_approved_at' => $now->copy()->subDays(2),
                'sender_guardian_approved_at' => $now->copy()->subDay(),
                'receiver_guardian_approved_at' => $now->copy()->subDay(),
                'serious_proposed_at' => null,
                'end_reason' => '',
                'created_at' => $now->copy()->subDays(2),
                'updated_at' => $now,
            ],
            // Case 2: Tahap 3 (Wali sudah sepakat, calon sedang taaruf)
            [
                'id' => 2,
                'sender_id' => 6,   // Umar
                'receiver_id' => 7, // Fathimah
                'status' => 'LANJUT',
                'current_stage' => 3,
                'sender_approved_at' => $now->copy()->subDays(5),
                'receiver_approved_at' => $now->copy()->subDays(5),
                'sender_guardian_approved_at' => $now->copy()->subDays(4),
                'receiver_guardian_approved_at' => $now->copy()->subDays(4),
                'serious_proposed_at' => null,
                'end_reason' => '',
                'created_at' => $now->copy()->subDays(5),
                'updated_at' => $now,
            ],
        ]);

        // 6. CHAT ROOMS
        DB::table('chat_rooms')->insert([
            [
                'id' => 1,
                'interest_id' => 1,
                'status' => 'unlocked',
                'expires_at' => $now->copy()->addDays(6),
                'created_at' => $now->copy()->subDay(),
                'updated_at' => $now,
            ],
            [
                'id' => 2,
                'interest_id' => 2,
                'status' => 'unlocked',
                'expires_at' => $now->copy()->addDays(5)->addHours(14),
                'created_at' => $now->copy()->subDays(3),
                'updated_at' => $now,
            ],
        ]);

        // 7. MESSAGES
        DB::table('messages')->insert([
            // --- Pesan Case 1 (Room 1 - Tahap 2: Wali ke Wali) ---
            [
                'room_id' => 1,
                'sender_id' => 4, // Wali Zayd
                'sender_role' => 'guardian',
                'content' => 'Assalamualaikum Pak Ibrahim. Saya Sulaiman, ayah dari Zayd. Terima kasih sudah berkenan menerima ikhtiar taaruf anak kami.',
                'created_at' => $now->copy()->subMinutes(40),
                'updated_at' => $now->copy()->subMinutes(40),
            ],
            [
                'room_id' => 1,
                'sender_id' => 5, // Wali Khadijah
                'sender_role' => 'guardian',
                'content' => 'Waalaikumussalam Pak Sulaiman. Alhamdulillah, setelah membaca CV Zayd dan berdiskusi dengan Khadijah, kami menyambut baik niat ini.',
                'created_at' => $now->copy()->subMinutes(35),
                'updated_at' => $now->copy()->subMinutes(35),
            ],
            [
                'room_id' => 1,
                'sender_id' => 4,
                'sender_role' => 'guardian',
                'content' => 'InsyaAllah Zayd sudah siap secara nafkah dan tempat tinggal. Jika Bapak berkenan, kita bisa buka sesi perkenalan untuk kedua anak kita di Tahap 3.',
                'created_at' => $now->copy()->subMinutes(30),
                'updated_at' => $now->copy()->subMinutes(30),
            ],

            // --- Pesan Case 2 (Room 2 - Tahap 3: Calon ke Calon) ---
            [
                'room_id' => 2,
                'sender_id' => 8, // Wali Umar (riwayat tahap 2)
                'sender_role' => 'guardian',
                'content' => 'Bismillah, kami para wali menyepakati ruang taaruf dibuka untuk ananda Umar dan Fathimah.',
                'created_at' => $now->copy()->subHours(2),
                'updated_at' => $now->copy()->subHours(2),
            ],
            [
                'room_id' => 2,
                'sender_id' => 6, // Umar
                'sender_role' => 'candidate',
                'content' => 'Assalamualaikum Ukhti. Terkait rencana tempat tinggal pasca menikah, bagaimana pandangan Ukhti mengenai kesiapan domisili mandiri?',
                'created_at' => $now->copy()->subMinutes(50),
                'updated_at' => $now->copy()->subMinutes(50),
            ],
            [
                'room_id' => 2,
                'sender_id' => 7, // Fathimah
                'sender_role' => 'candidate',
                'content' => 'Waalaikumussalam. Bismillah, terkait tempat tinggal saya fleksibel mengikuti suami asalkan kondusif untuk ibadah dan dekat dengan fasilitas keluarga.',
                'created_at' => $now->copy()->subMinutes(45),
                'updated_at' => $now->copy()->subMinutes(45),
            ],
            [
                'room_id' => 2,
                'sender_id' => 6, // Umar
                'sender_role' => 'candidate',
                'content' => 'Alhamdulillah, sejalan dengan visi saya. Untuk 1-2 tahun pertama kemungkinan besar kita akan mengontrak rumah terlebih dahulu.',
                'created_at' => $now->copy()->subMinutes(40),
                'updated_at' => $now->copy()->subMinutes(40),
            ],
            [
                'room_id' => 2,
                'sender_id' => 7, // Fathimah
                'sender_role' => 'candidate',
                'content' => 'Sama sekali tidak keberatan, Akhi. Justru mengontrak di awal pernikahan adalah langkah yang realistis untuk belajar mandiri.',
                'created_at' => $now->copy()->subMinutes(35),
                'updated_at' => $now->copy()->subMinutes(35),
            ],
        ]);
    }
}
