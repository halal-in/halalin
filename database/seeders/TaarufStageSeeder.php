<?php

namespace Database\Seeders;

use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\GuardianInvitation;
use App\Models\Interest;
use App\Models\Message;
use App\Models\PendampingAssociation;
use App\Models\PendampingInvitation;
use App\Models\PhotoAccessGrant;
use App\Models\User;
use App\Models\UserBlock;
use App\Notifications\AccountModerationNotification;
use Database\Seeders\Concerns\SeedsDemoData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * One scenario per ta'aruf state, plus invitations, photo grants, a block and
 * notifications. The two stage 2 and 3 conversations live in ZawjanSeeder.
 * Password semua akun: password. Safe to run again.
 */
class TaarufStageSeeder extends Seeder
{
    use SeedsDemoData;

    /** slug => [name, gender, age, city, occupation, wali name or null] */
    private const CANDIDATES = [
        'rizky' => ['Rizky Maulana', 'male', 27, 'Bandung', 'Software Engineer', 'Hasan'],
        'nabila' => ['Nabila Sari, S.Ds.', 'female', 24, 'Bandung', 'UI/UX Designer', 'Mansyur'],
        'farah' => ['Farah Rahmani, M.Pd.', 'female', 28, 'Sleman', 'Pengajar Bahasa Arab', 'Abdullah'],
        'hanif' => ['Hanif Pratama', 'male', 28, 'Jakarta Selatan', 'Arsitek', 'Sulaiman'],
        'aisyah' => ['Aisyah Fauziah, dr.', 'female', 26, 'Jakarta Selatan', 'Dokter Umum', 'H. Ahmad'],
        'ilham' => ['Ilham Ramadhan', 'male', 29, 'Depok', 'Guru', 'Mahmud'],
        'salma' => ['Salma Azzahra', 'female', 25, 'Bogor', 'Apoteker', 'Ridwan'],
        'yusuf' => ['Yusuf Hidayat', 'male', 30, 'Bekasi', 'Pengusaha', 'Harun'],
        'maryam' => ['Maryam Nuraini', 'female', 27, 'Bekasi', 'Dosen', 'Ismail'],
        'fajar' => ['Fajar Nugroho', 'male', 26, 'Semarang', 'Akuntan', 'Darmawan'],
        'laila' => ['Laila Kusuma', 'female', 24, 'Semarang', 'Perawat', 'Suryadi'],
        'farhan' => ['Muhammad Farhan', 'male', 25, 'Cimahi', 'Analis Data', 'Fauzan'],
        'putri' => ['Aisyah Putri', 'female', 23, 'Bandung', 'Ilustrator', 'Ust. Ahmad Fauzi'],
        'dani' => ['Dani Firmansyah', 'male', 31, 'Surabaya', 'Konsultan', 'Rahmat'],
        'sarah' => ['Sarah Amanda', 'female', 27, 'Surabaya', 'Psikolog', 'Junaidi'],
        'reza' => ['Reza Ananda', 'male', 32, 'Medan', 'Insinyur Sipil', 'Lukman'],
        'nisa' => ['Nisa Khoirunnisa', 'female', 26, 'Medan', 'Ahli Gizi', 'Zainal'],
        'bilal' => ['Bilal Setiawan', 'male', 25, 'Surabaya', 'Desainer', null],
    ];

    private int $phone = 0;

    public function run(): void
    {
        $this->call(ModeratorSeeder::class);

        DB::transaction(function () {
            /** @var array<string, User> $people */
            $people = [];
            foreach (self::CANDIDATES as $slug => [$name, $gender, $age, $city, $occupation, $wali]) {
                $people[$slug] = $this->person("{$slug}@zawjan.test", 'candidate', $name, $gender, $age, $city, $occupation);
                $this->cv($people[$slug], $this->answers($occupation, $city));

                if ($wali !== null) {
                    $people["wali.{$slug}"] = $this->person("wali.{$slug}@zawjan.test", 'guardian', "Bpk. {$wali}", 'male', 55, $city, 'Wiraswasta');
                    Guardian::firstOrCreate(['user_id' => $people["wali.{$slug}"]->id, 'ward_user_id' => $people[$slug]->id]);
                }
            }

            $cases = $this->interests($people);
            $this->invitations($people);
            $this->pendamping($people);
            $this->photoGrants($people, $cases);
            UserBlock::firstOrCreate(
                ['blocker_id' => $people['salma']->id, 'blocked_id' => $people['ilham']->id],
                ['reason' => 'Tidak ingin dihubungi kembali.'],
            );
            $this->notifications($people['rizky']);
        });
    }

    private function person(string $email, string $role, string $name, string $gender, int $age, string $city, string $occupation): User
    {
        $user = $this->account($email, $role, [
            'name' => $name,
            'gender' => $gender,
            'age' => $age,
            'location' => $city,
            'occupation' => $occupation,
            'phone_number' => sprintf('0813%08d', ++$this->phone),
        ]);
        $this->identity($user);
        $this->photo($user);
        $this->consents($user);

        return $user;
    }

    /**
     * @param  array<string, User>  $people
     * @return array<string, Interest>
     */
    private function interests(array $people): array
    {
        $days = (int) config('taaruf.response_deadline_days');
        $ago = fn (int $n) => now()->subDays($n);
        $approved = fn (int $n) => [
            'sender_approved_at' => $ago($n),
            'receiver_approved_at' => $ago($n),
            'sender_guardian_approved_at' => $ago($n),
            'receiver_guardian_approved_at' => $ago($n),
        ];

        /** @var array<string, array<string, mixed>> $scenarios */
        $scenarios = [
            // Waiting: two incoming for rizky, one sent by hanif, one past its deadline.
            'nabila|rizky' => ['sender_approved_at' => $ago(4), 'created_at' => $ago(4)],
            'farah|rizky' => ['sender_approved_at' => $ago(1), 'created_at' => $ago(1)],
            'hanif|aisyah' => ['sender_approved_at' => now()],
            'fajar|laila' => ['sender_approved_at' => $ago($days + 1), 'created_at' => $ago($days + 1)],
            // Ended.
            'ilham|salma' => [
                'status' => Interest::STATUS_BERHENTI, 'sender_approved_at' => $ago(5), 'created_at' => $ago(5),
                'end_type' => Interest::END_DECLINED, 'end_reason' => 'Belum ada kecocokan rencana domisili.',
                'ended_by' => $people['salma']->id, 'ended_at' => $ago(3),
            ],
            'yusuf|maryam' => [
                ...$approved(10), 'status' => Interest::STATUS_BERHENTI, 'current_stage' => 3, 'created_at' => $ago(12),
                'sender_guardian_chat_approved_at' => $ago(8), 'receiver_guardian_chat_approved_at' => $ago(8),
                'end_type' => Interest::END_TERMINATED, 'end_reason' => 'Kedua keluarga sepakat tidak melanjutkan proses.',
                'ended_by' => $people['wali.maryam']->id, 'ended_at' => $ago(2),
            ],
            // Waiting for the receiver's wali in the guardian portal.
            'farhan|putri' => [
                'sender_approved_at' => $ago(2), 'receiver_approved_at' => $ago(2),
                'sender_guardian_approved_at' => $ago(1), 'created_at' => $ago(2),
            ],
            // Khitbah with one approval, and a completed akad.
            'dani|sarah' => [
                ...$approved(20), 'status' => Interest::STATUS_LANJUT, 'current_stage' => 4, 'stage' => 'khitbah',
                'serious_proposed_at' => $ago(3), 'stage4_sender_approved_at' => $ago(2), 'created_at' => $ago(22),
            ],
            'reza|nisa' => [
                ...$approved(40), 'status' => Interest::STATUS_LANJUT, 'current_stage' => 4, 'stage' => 'akad',
                'serious_proposed_at' => $ago(20), 'akad_at' => $ago(1), 'created_at' => $ago(42),
                'stage4_sender_approved_at' => $ago(15), 'stage4_receiver_approved_at' => $ago(15),
                'stage4_sender_guardian_approved_at' => $ago(14), 'stage4_receiver_guardian_approved_at' => $ago(14),
            ],
        ];

        $cases = [];
        foreach ($scenarios as $pair => $attributes) {
            [$sender, $receiver] = explode('|', $pair);
            $interest = Interest::firstOrNew(['sender_id' => $people[$sender]->id, 'receiver_id' => $people[$receiver]->id]);

            if (! $interest->exists) {
                $interest->forceFill([
                    'status' => Interest::STATUS_JEDA,
                    'current_stage' => 1,
                    'stage' => 'biodata',
                    'message' => 'Bismillah. Semoga ikhtiar ini menjadi jalan untuk saling mengenal dengan pendampingan wali.',
                    'response_expires_at' => ($attributes['sender_approved_at'] ?? now())->copy()->addDays($days),
                    ...$attributes,
                ])->save();
            }

            $cases[$pair] = $interest;
        }

        $this->conversation($cases['yusuf|maryam'], 'blocked', [
            [$people['wali.yusuf'], 'guardian', 'Bismillah, kami menyepakati ruang ta’aruf dibuka untuk kedua calon.'],
            [$people['yusuf'], 'candidate', 'Assalamu’alaikum. Bagaimana pandangan Ukhti mengenai rencana tempat tinggal?'],
            [$people['maryam'], 'candidate', 'Wa’alaikumussalam. Saya berharap tetap dekat dengan orang tua.'],
        ]);
        $this->conversation($cases['farhan|putri'], 'locked', [
            [$people['farhan'], 'candidate', 'Assalamu’alaikum. Izin menyampaikan visi keluarga dan rencana domisili.'],
            [$people['putri'], 'candidate', 'Wa’alaikumussalam. Baik, silakan disampaikan agar dipahami bersama wali.'],
        ]);

        return $cases;
    }

    /** @param  list<array{User, string, string}>  $messages */
    private function conversation(Interest $interest, string $status, array $messages): void
    {
        $room = ChatRoom::firstOrCreate(
            ['interest_id' => $interest->id],
            ['status' => $status, 'expires_at' => now()->addDays(7)],
        );

        foreach ($messages as [$sender, $role, $content]) {
            Message::firstOrCreate(
                ['room_id' => $room->id, 'sender_id' => $sender->id, 'content' => $content],
                ['sender_role' => $role, 'is_encrypted' => false],
            );
        }
    }

    /** @param  array<string, User>  $people */
    private function invitations(array $people): void
    {
        $rows = [
            ['bilal', 'wali.rizky', GuardianInvitation::STATUS_PENDING],
            ['bilal', 'wali.hanif', GuardianInvitation::STATUS_DECLINED],
            ['rizky', 'wali.rizky', GuardianInvitation::STATUS_ACCEPTED],
        ];

        foreach ($rows as [$candidate, $guardian, $status]) {
            GuardianInvitation::firstOrCreate(
                ['candidate_id' => $people[$candidate]->id, 'guardian_id' => $people[$guardian]->id],
                [
                    'status' => $status,
                    'message' => 'Mohon kesediaan Bapak mendampingi proses ta’aruf saya.',
                    'responded_at' => $status === GuardianInvitation::STATUS_PENDING ? null : now()->subDay(),
                ],
            );
        }
    }

    /** @param  array<string, User>  $people */
    private function pendamping(array $people): void
    {
        if (! PendampingAssociation::where('participant_id', $people['bilal']->id)->exists()) {
            $link = new PendampingAssociation(['pendamping_id' => $people['wali.farah']->id, 'accepted_at' => now()->subDays(3)]);
            $link->participant()->associate($people['bilal']);
            $link->save();
        }

        if (! PendampingInvitation::where('participant_id', $people['nabila']->id)->exists()) {
            $invitation = new PendampingInvitation([
                'recipient_email_fingerprint' => hash('sha256', 'pendamping.undangan@zawjan.test'),
                'credential_digest' => hash('sha256', Str::random(40)),
                'created_at' => now(),
                'expires_at' => now()->addDays(7),
            ]);
            $invitation->participant()->associate($people['nabila']);
            $invitation->save();
        }
    }

    /**
     * @param  array<string, User>  $people
     * @param  array<string, Interest>  $cases
     */
    private function photoGrants(array $people, array $cases): void
    {
        $rows = [
            // Only a running (LANJUT) case can be confirmed by the wali.
            ['dani|sarah', 'dani', 'sarah', ['status' => 'pending_pendamping']],
            ['dani|sarah', 'sarah', 'dani', [
                'status' => 'active', 'confirmed_by_pendamping_id' => $people['wali.sarah']->id, 'confirmed_at' => now()->subDays(5),
            ]],
            ['yusuf|maryam', 'maryam', 'yusuf', [
                'status' => 'revoked', 'confirmed_by_pendamping_id' => $people['wali.maryam']->id,
                'confirmed_at' => now()->subDays(8), 'revoked_at' => now()->subDays(2), 'revoked_reason' => 'interest_ended',
            ]],
        ];

        foreach ($rows as [$pair, $owner, $recipient, $attributes]) {
            PhotoAccessGrant::firstOrCreate([
                'photo_id' => $this->photo($people[$owner]),
                'owner_id' => $people[$owner]->id,
                'recipient_id' => $people[$recipient]->id,
                'interest_id' => $cases[$pair]->id,
            ], $attributes);
        }
    }

    private function notifications(User $user): void
    {
        if ($user->notifications()->exists()) {
            return;
        }

        $rows = [
            ['Pengajuan baru', 'Ada pengajuan ta’aruf yang menunggu jawaban Anda.', null],
            ['Verifikasi disetujui', 'Dokumen identitas Anda sudah disetujui.', now()->subDay()],
        ];

        foreach ($rows as [$title, $body, $readAt]) {
            $user->notifications()->create([
                'id' => (string) Str::uuid(),
                'type' => AccountModerationNotification::class,
                'data' => ['category' => 'taaruf', 'action' => 'info', 'title' => $title, 'body' => $body, 'url' => '/pengajuan'],
                'read_at' => $readAt,
            ]);
        }
    }
}
