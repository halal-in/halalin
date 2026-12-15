<?php

namespace Database\Seeders;

use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Skenario modul Pengajuan. Password semua akun: password
 */
class TaarufScenarioSeeder extends Seeder
{
    private int $phoneSequence = 0;

    public function run(): void
    {
        $this->completeHalalinCandidates();

        $deadlineDays = (int) config('taaruf.response_deadline_days');

        // 1. Satu ikhwan dengan dua pengajuan masuk yang menunggu
        $rizky = $this->candidate('rizky', 'Rizky Maulana', 'male', 27, 'Software Engineer', 'Bandung');
        $nabila = $this->candidate('nabila', 'Nabila Sari, S.Ds.', 'female', 24, 'UI/UX Designer', 'Bandung');
        $farah = $this->candidate('farah', 'Farah Rahmani, M.Pd.', 'female', 28, 'Pengajar Bahasa Arab', 'Sleman');

        foreach ([[$nabila, 4], [$farah, 1]] as [$sender, $daysAgo]) {
            $this->interest($sender, $rizky, [
                'message' => 'Bismillah. Semoga ikhtiar ini menjadi jalan untuk saling mengenal dengan niat yang baik dan pendampingan wali.',
                'sender_approved_at' => now()->subDays($daysAgo),
                'response_expires_at' => now()->subDays($daysAgo)->addDays($deadlineDays),
                'created_at' => now()->subDays($daysAgo),
            ]);
        }

        // 2. Satu ikhwan dengan satu pengajuan terkirim yang menunggu
        $hanif = $this->candidate('hanif', 'Hanif Pratama', 'male', 28, 'Arsitek', 'Jakarta Selatan');
        $aisyah = $this->candidate('aisyah', 'Aisyah Fauziah, dr.', 'female', 26, 'Dokter Umum', 'Jakarta Selatan');

        $this->interest($hanif, $aisyah, [
            'message' => 'Bismillah. Saya ingin mengenal Ukhti lebih lanjut dengan pendampingan kedua wali.',
            'sender_approved_at' => now(),
            'response_expires_at' => now()->addDays($deadlineDays),
        ]);

        // 3. Pengajuan ditolak
        $ilham = $this->candidate('ilham', 'Ilham Ramadhan', 'male', 29, 'Guru', 'Depok');
        $salma = $this->candidate('salma', 'Salma Azzahra', 'female', 25, 'Apoteker', 'Bogor');

        $this->interest($ilham, $salma, [
            'status' => Interest::STATUS_BERHENTI,
            'sender_approved_at' => now()->subDays(5),
            'response_expires_at' => now()->subDays(5)->addDays($deadlineDays),
            'end_type' => Interest::END_DECLINED,
            'end_reason' => 'Belum ada kecocokan rencana domisili.',
            'ended_by' => $salma->id,
            'ended_at' => now()->subDays(3),
            'created_at' => now()->subDays(5),
        ]);

        // 4. Ta'aruf dihentikan setelah ada chat
        $yusuf = $this->candidate('yusuf', 'Yusuf Hidayat', 'male', 30, 'Pengusaha', 'Bekasi');
        $maryam = $this->candidate('maryam', 'Maryam Nuraini', 'female', 27, 'Dosen', 'Bekasi');
        $yusufGuardian = $this->guardianOf($yusuf);
        $maryamGuardian = $this->guardianOf($maryam);

        $terminated = $this->interest($yusuf, $maryam, [
            'status' => Interest::STATUS_BERHENTI,
            'current_stage' => 3,
            'sender_approved_at' => now()->subDays(12),
            'receiver_approved_at' => now()->subDays(11),
            'sender_guardian_approved_at' => now()->subDays(10),
            'receiver_guardian_approved_at' => now()->subDays(10),
            'sender_guardian_chat_approved_at' => now()->subDays(8),
            'receiver_guardian_chat_approved_at' => now()->subDays(8),
            'response_expires_at' => now()->subDays(12)->addDays($deadlineDays),
            'end_type' => Interest::END_TERMINATED,
            'end_reason' => 'Kedua keluarga sepakat tidak melanjutkan proses.',
            'ended_by' => $maryamGuardian->id,
            'ended_at' => now()->subDays(2),
            'created_at' => now()->subDays(12),
        ]);

        $room = ChatRoom::firstOrCreate(
            ['interest_id' => $terminated->id],
            ['status' => 'blocked', 'expires_at' => now()->subDay()],
        );

        $messages = [
            [$yusufGuardian, 'guardian', 'Bismillah, kami menyepakati ruang ta’aruf dibuka untuk kedua calon.', 8],
            [$yusuf, 'candidate', 'Assalamu’alaikum. Bagaimana pandangan Ukhti mengenai rencana tempat tinggal?', 7],
            [$maryam, 'candidate', 'Wa’alaikumussalam. Saya berharap tetap dekat dengan orang tua.', 6],
        ];

        foreach ($messages as [$sender, $role, $content, $daysAgo]) {
            $message = Message::firstOrNew([
                'room_id' => $room->id,
                'sender_id' => $sender->id,
                'sender_role' => $role,
                'content' => $content,
            ]);
            $message->forceFill(['created_at' => now()->subDays($daysAgo)])->save();
        }

        // 5. Pengajuan lewat batas jawab, belum ditandai kedaluwarsa
        $fajar = $this->candidate('fajar', 'Fajar Nugroho', 'male', 26, 'Akuntan', 'Semarang');
        $laila = $this->candidate('laila', 'Laila Kusuma', 'female', 24, 'Perawat', 'Semarang');
        $sentAt = now()->subDays($deadlineDays + 1);

        $this->interest($fajar, $laila, [
            'message' => 'Bismillah. Semoga Allah memudahkan ikhtiar ini.',
            'sender_approved_at' => $sentAt,
            'response_expires_at' => $sentAt->addDays($deadlineDays),
            'created_at' => $sentAt,
        ]);

        // 6. Calon tanpa wali
        $this->candidate('bilal', 'Bilal Setiawan', 'male', 25, 'Desainer', 'Surabaya', hasGuardian: false);
    }

    private function completeHalalinCandidates(): void
    {
        $profiles = [
            'zayd@halalin.test' => ['male', 'Software Engineer'],
            'khadijah@halalin.test' => ['female', 'Guru'],
            'umar@halalin.test' => ['male', 'Pengusaha'],
            'fathimah@halalin.test' => ['female', 'Desainer'],
        ];

        foreach ($profiles as $email => [$gender, $occupation]) {
            User::where('email', $email)->update([
                'gender' => $gender,
                'occupation' => $occupation,
            ]);
        }
    }

    private function candidate(
        string $slug,
        string $name,
        string $gender,
        int $age,
        string $occupation,
        string $location,
        bool $hasGuardian = true,
    ): User {
        $candidate = $this->user('candidate', "{$slug}@zawjan.test", $name, $gender, $age, $occupation, $location);

        if ($hasGuardian) {
            $guardian = $this->user('guardian', "wali.{$slug}@zawjan.test", 'Bpk. '.$this->guardianName($slug), 'male', 55, 'Wiraswasta', $location);

            Guardian::firstOrCreate([
                'user_id' => $guardian->id,
                'ward_user_id' => $candidate->id,
            ]);
        }

        return $candidate;
    }

    private function user(
        string $role,
        string $email,
        string $name,
        string $gender,
        int $age,
        string $occupation,
        string $location,
    ): User {
        $user = User::firstOrNew(['email' => $email]);

        $user->forceFill([
            'role_id' => Role::firstOrCreate(['name' => $role])->getKey(),
            'name' => $name,
            'password' => Hash::make('password'),
            'email_verified_at' => now(),
            'phone_number' => sprintf('0813%08d', ++$this->phoneSequence),
            'is_verified' => true,
            'is_blocked' => false,
            'age' => (string) $age,
            'location' => $location,
            'gender' => $gender,
            'occupation' => $occupation,
        ])->save();

        return $user;
    }

    private function guardianName(string $slug): string
    {
        return [
            'rizky' => 'Hasan',
            'nabila' => 'Mansyur',
            'farah' => 'Abdullah',
            'hanif' => 'Sulaiman',
            'aisyah' => 'H. Ahmad',
            'ilham' => 'Mahmud',
            'salma' => 'Ridwan',
            'yusuf' => 'Harun',
            'maryam' => 'Ismail',
            'fajar' => 'Darmawan',
            'laila' => 'Suryadi',
        ][$slug];
    }

    private function guardianOf(User $candidate): User
    {
        return User::whereIn('id', Guardian::where('ward_user_id', $candidate->id)->select('user_id'))->firstOrFail();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function interest(User $sender, User $receiver, array $attributes): Interest
    {
        $interest = Interest::firstOrNew([
            'sender_id' => $sender->id,
            'receiver_id' => $receiver->id,
        ]);

        $interest->forceFill([
            'status' => Interest::STATUS_JEDA,
            'current_stage' => 1,
            ...$attributes,
        ])->save();

        return $interest;
    }
}
