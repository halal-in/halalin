<?php

namespace Database\Seeders;

use App\Models\User;
use Database\Seeders\Concerns\SeedsDemoData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ZawjanSeeder extends Seeder
{
    use SeedsDemoData;

    /** [education, occupation] per candidate; guardians are 'Wiraswasta'. */
    private const CANDIDATES = [
        'zayd' => ['Sarjana', 'Software Engineer'],
        'khadijah' => ['Sarjana', 'Guru'],
        'umar' => ['Diploma', 'Pengusaha'],
        'fathimah' => ['Magister', 'Desainer'],
        'bilal' => ['SMA/sederajat', 'Teknisi'],
        'aisyah' => ['Lainnya: Pondok pesantren', 'Pengajar'],
    ];

    // Keep the login aliases used by the authentication suite.
    private const ACCOUNTS = [
        'zayd' => ['candidate', 'Akh Zayd', 'male', '081200000002', 26, 'Jakarta Selatan'],
        'khadijah' => ['candidate', 'Ukh Khadijah', 'female', '081200000003', 24, 'Depok'],
        'wali.zayd' => ['guardian', 'Bpk. Sulaiman (Wali Zayd)', 'male', '081200000004', 54, 'Jakarta Selatan'],
        'wali.khadijah' => ['guardian', 'Bpk. Ibrahim (Wali Khadijah)', 'male', '081200000005', 52, 'Depok'],
        'umar' => ['candidate', 'Akh Umar', 'male', '081200000006', 27, 'Bandung'],
        'fathimah' => ['candidate', 'Ukh Fathimah A.', 'female', '081200000007', 25, 'Cimahi'],
        'wali.umar' => ['guardian', 'Bpk. Hendra', 'male', '081200000008', 55, 'Bandung'],
        'wali.fathimah' => ['guardian', 'Bpk. Ahmad', 'male', '081200000009', 53, 'Cimahi'],
        'bilal' => ['candidate', 'Akh Bilal', 'male', '081200000010', 28, 'Bekasi'],
        'aisyah' => ['candidate', 'Ukh Aisyah', 'female', '081200000011', 23, 'Bogor'],
        'wali.bilal' => ['guardian', 'Bpk. Rahman (Wali Bilal)', 'male', '081200000012', 56, 'Bekasi'],
        'wali.aisyah' => ['guardian', 'Bpk. Yusuf (Wali Aisyah)', 'male', '081200000013', 51, 'Bogor'],
    ];

    public function run(): void
    {
        // Approvals need a real reviewer to count as final.
        $this->call(ModeratorSeeder::class);

        DB::transaction(function () {
            $users = $this->seedAccounts();

            $this->seedConversation($users, 'zayd', 'khadijah', 2, [
                ['wali.zayd', 40, 'Assalamualaikum Pak Ibrahim. Saya Sulaiman, ayah dari Zayd. Terima kasih sudah berkenan menerima ikhtiar taaruf anak kami.'],
                ['wali.khadijah', 35, 'Waalaikumussalam Pak Sulaiman. Alhamdulillah, setelah membaca CV Zayd dan berdiskusi dengan Khadijah, kami menyambut baik niat ini.'],
                ['wali.zayd', 30, 'InsyaAllah Zayd sudah siap secara nafkah dan tempat tinggal. Jika Bapak berkenan, kita bisa buka sesi perkenalan untuk kedua anak kita di Tahap 3.'],
            ]);

            // The first message predates the transition to candidate chat.
            $this->seedConversation($users, 'umar', 'fathimah', 3, [
                ['wali.umar', 120, 'Bismillah, kami para wali menyepakati ruang taaruf dibuka untuk ananda Umar dan Fathimah.'],
                ['umar', 50, 'Assalamualaikum Ukhti. Terkait rencana tempat tinggal pasca menikah, bagaimana pandangan Ukhti mengenai kesiapan domisili mandiri?'],
                ['fathimah', 45, 'Waalaikumussalam. Bismillah, terkait tempat tinggal saya fleksibel mengikuti suami asalkan kondusif untuk ibadah dan dekat dengan fasilitas keluarga.'],
                ['umar', 40, 'Alhamdulillah, sejalan dengan visi saya. Untuk 1-2 tahun pertama kemungkinan besar kita akan mengontrak rumah terlebih dahulu.'],
                ['fathimah', 35, 'Sama sekali tidak keberatan, Akhi. Justru mengontrak di awal pernikahan adalah langkah yang realistis untuk belajar mandiri.'],
            ]);
        });
    }

    /** @return array<string, int> */
    private function seedAccounts(): array
    {
        $now = now();
        $password = Hash::make('password');
        $roles = DB::table('roles')->pluck('id', 'name');
        $users = [];

        foreach (self::ACCOUNTS as $key => [$role, $name, $gender, $phone, $age, $city]) {
            // Fail on a collision instead of attaching a demo case to an existing account.
            $id = DB::table('users')->insertGetId([
                'role_id' => $roles[$role],
                'name' => $name,
                'email' => $key.'@halalin.test',
                'email_verified_at' => $now,
                'password' => $password,
                'phone_number' => $phone,
                'gender' => $gender,
                'is_verified' => true,
                'age' => (string) $age,
                'date_of_birth' => User::ageCalendarDate()->subYearsNoOverflow($age)->toDateString(),
                'location' => $city,
                'is_blocked' => false,
                'warning_count' => 0,
                'occupation' => self::CANDIDATES[$key][1] ?? 'Wiraswasta',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $users[$key] = $id;

            $user = User::findOrFail($id);
            $this->identity($user);
            $this->photo($user);
            $this->consents($user);

            if (isset(self::CANDIDATES[$key])) {
                [$education, $occupation] = self::CANDIDATES[$key];
                $this->cv($user, $this->answers($occupation, $city, $education));
            }
        }

        return $users;
    }

    /**
     * @param  array<string, int>  $users
     * @param  list<array{string, int, string}>  $messages  Sender, minutes ago, content.
     */
    private function seedConversation(array $users, string $sender, string $receiver, int $stage, array $messages): void
    {
        $now = now()->toImmutable();
        foreach ([$sender, $receiver] as $candidate) {
            DB::table('guardians')->insert([
                'user_id' => $users['wali.'.$candidate],
                'ward_user_id' => $users[$candidate],
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $started = $now->subDays($stage === 2 ? 2 : 5);
        $interestId = DB::table('interests')->insertGetId([
            'sender_id' => $users[$sender],
            'receiver_id' => $users[$receiver],
            'status' => 'LANJUT',
            'current_stage' => $stage,
            'sender_approved_at' => $started,
            'receiver_approved_at' => $started,
            'sender_guardian_approved_at' => $started->addDay(),
            'receiver_guardian_approved_at' => $started->addDay(),
            'stage' => $stage === 2 ? 'biodata' : 'tanya_jawab',
            'message' => 'Bismillah, saya ingin mengenal lebih lanjut dengan pendampingan wali.',
            'response_expires_at' => $started->addDays((int) config('taaruf.response_deadline_days')),
            'created_at' => $started,
            'updated_at' => $now,
        ]);

        $roomId = DB::table('chat_rooms')->insertGetId([
            'interest_id' => $interestId,
            'status' => 'unlocked',
            'expires_at' => $stage === 2 ? $now->addDays(6) : $now->addDays(5)->addHours(14),
            'created_at' => $now->subDays($stage === 2 ? 1 : 3),
            'updated_at' => $now,
        ]);

        foreach ($messages as [$author, $minutesAgo, $content]) {
            $sentAt = $now->subMinutes($minutesAgo);
            DB::table('messages')->insert([
                'room_id' => $roomId,
                'sender_id' => $users[$author],
                'sender_role' => self::ACCOUNTS[$author][0],
                'content' => $content,
                'is_encrypted' => false,
                'created_at' => $sentAt,
                'updated_at' => $sentAt,
            ]);
        }
    }
}
