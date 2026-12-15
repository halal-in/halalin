<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\Message;
use App\Models\Role;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Moderator panel: roles, default permission matrix, demo moderators and demo data
 * (participants, KYC, ta'aruf, reports, audit log). Idempotent: safe to run again.
 * See docs/database/2026-12-06-migration-panel-moderator.md.
 */
class AdminPanelSeeder extends Seeder
{
    private const ROLES = [
        'super_admin' => [
            'label' => 'Super Admin / Lead Moderator', 'tier' => 'TIER 01 • OTORITAS MUTLAK', 'scope' => 'Semua (100%)',
            'description' => 'Konfigurasi sistem mendalam, hapus akun permanen, kelola hak akses RBAC, audit log forensik, dan pemulihan krisis privasi.',
            'permissions' => [], // always all permissions
        ],
        'ustaz' => [
            'label' => "Ustaz / Pendamping Ta'aruf", 'tier' => "TIER 02 • MEDIATOR SYAR'I", 'scope' => 'Interaksi & Konseling',
            'description' => "Pendampingan chat ta'aruf 3-arah, fasilitasi jadwal nadhor & temu wali, nasihat syariah, serta pemberian teguran pelanggaran adab.",
            'permissions' => ['dashboard', 'chat_companion', 'nadhor'],
        ],
        'reviewer_kyc' => [
            'label' => 'Tim Reviewer KYC & Dokumen', 'tier' => 'TIER 03 • VALIDASI IDENTITAS', 'scope' => 'Berkas Identitas',
            'description' => "Verifikasi keaslian KTP, persetujuan foto profil syar'i, validasi nomor kontak wali nasab. Dibatasi tanpa akses isi chat privat.",
            'permissions' => ['dashboard', 'kyc_view', 'kyc_decide'],
        ],
        'tim_aduan' => [
            'label' => 'Tim Penanganan Aduan', 'tier' => 'TIER 03 • DISIPLIN & KEPATUHAN', 'scope' => 'Tiket & Sanksi',
            'description' => 'Investigasi tiket laporan pelecehan, telaah bukti screenshoot, penerapan sanksi pembekuan sementara hingga suspensi akun permanen.',
            'permissions' => ['dashboard', 'reports', 'sanctions'],
        ],
    ];

    private const MODERATORS = [
        ['sari@zawjan.id', 'Sari Hidayah', 'super_admin', 'akhwat'],
        ['ridwan@zawjan.id', 'Ust. Ridwan M.A.', 'ustaz', 'ikhwan'],
        ['hasan@zawjan.id', 'Hasan Basri', 'reviewer_kyc', 'ikhwan'],
        ['lina@zawjan.id', 'Lina Fauziah', 'tim_aduan', 'akhwat'],
    ];

    /**
     * Participants: [name, gender, age, city, registered days ago, state].
     * state: verified | pending | pending-priority | reupload | warning | suspended | banned
     */
    private const PARTICIPANTS = [
        // 12 waiting for KYC review (7 ikhwan, 5 akhwat, 4 priority)
        ['Ahmad Zaki Al-Fatih', 'ikhwan', 28, 'Jakarta Selatan', 0, 'pending-priority'],
        ['Nurul Azizah', 'akhwat', 24, 'Bandung', 0, 'pending-priority'],
        ['Rizal Hakim', 'ikhwan', 29, 'Jakarta Timur', 1, 'pending-priority'],
        ['Fatimah Zahra', 'akhwat', 25, 'Bandung', 1, 'pending-priority'],
        ['Muhammad Faisal', 'ikhwan', 31, 'Surabaya', 1, 'pending'],
        ['Siti Rahmawati', 'akhwat', 26, 'Yogyakarta', 2, 'pending'],
        ['Arif Budiman', 'ikhwan', 30, 'Semarang', 2, 'pending'],
        ['Hanif Abdullah', 'ikhwan', 27, 'Cilacap', 3, 'pending'],
        ['Laila Nur Aini', 'akhwat', 26, 'Surabaya', 3, 'pending'],
        ['Yusuf Maulana', 'ikhwan', 31, 'Medan', 4, 'pending'],
        ['Ilham Saputra', 'ikhwan', 28, 'Balikpapan', 4, 'pending'],
        ['Khadijah Ramadhani', 'akhwat', 24, 'Makassar', 5, 'pending'],
        // Verified participants
        ['Fajar Maulana', 'ikhwan', 29, 'Jakarta Selatan', 6, 'verified'],
        ['Annisa Tri Handayani', 'akhwat', 25, 'Bandung', 7, 'verified'],
        ['Maryam Luthfiah', 'akhwat', 27, 'Yogyakarta', 8, 'warning'],
        ['Hendra Gunawan', 'ikhwan', 35, 'Bekasi', 9, 'suspended'],
        ['Fikri Maulidan', 'ikhwan', 30, 'Bogor', 10, 'banned'],
        ['Rizky Kurniawan', 'ikhwan', 30, 'Medan', 11, 'reupload'],
        ['Aisyah Rahmah', 'akhwat', 26, 'Depok', 12, 'verified'],
        ['Dimas Pratama', 'ikhwan', 32, 'Surabaya', 13, 'verified'],
        ['Salma Khairunnisa', 'akhwat', 23, 'Malang', 14, 'verified'],
        ['Rian Aditya', 'ikhwan', 28, 'Tangerang', 15, 'warning'],
        ['Nadia Putri', 'akhwat', 24, 'Solo', 16, 'verified'],
        ['Rizal Hidayat', 'ikhwan', 31, 'Cirebon', 17, 'verified'],
        ['Hana Zulaikha', 'akhwat', 25, 'Bandung', 18, 'verified'],
        ['Yusuf Baihaqi', 'ikhwan', 27, 'Padang', 19, 'verified'],
        ['Dewi Kartika Ningrum', 'akhwat', 26, 'Bekasi', 20, 'verified'],
        ['Bambang Triatmojo', 'ikhwan', 33, 'Klaten', 21, 'verified'],
        ['Zahra Amalia', 'akhwat', 22, 'Bogor', 22, 'verified'],
        ['Farhan Ramadhan', 'ikhwan', 29, 'Depok', 23, 'verified'],
        ['Ummu Kultsum', 'akhwat', 28, 'Palembang', 24, 'verified'],
        ['Galih Prasetyo', 'ikhwan', 30, 'Pekanbaru', 25, 'verified'],
        ['Intan Permatasari', 'akhwat', 24, 'Denpasar', 26, 'verified'],
        ['Taufik Hidayat', 'ikhwan', 34, 'Banjarmasin', 27, 'verified'],
        ['Rahma Lestari', 'akhwat', 23, 'Depok', 28, 'verified'],
        ['Wildan Firdaus', 'ikhwan', 26, 'Tasikmalaya', 29, 'verified'],
    ];

    /** [sender, receiver, stage, receiver's wali approved, akad this month] */
    private const INTERESTS = [
        ['Fajar Maulana', 'Annisa Tri Handayani', 'tanya_jawab', true, false],
        ['Dimas Pratama', 'Aisyah Rahmah', 'biodata', false, false],
        ['Hendra Gunawan', 'Salma Khairunnisa', 'tanya_jawab', true, false],
        ['Rian Aditya', 'Nadia Putri', 'tanya_jawab', false, false],
        ['Rizal Hidayat', 'Hana Zulaikha', 'nadhor', true, false],
        ['Yusuf Baihaqi', 'Dewi Kartika Ningrum', 'biodata', false, false],
        ['Bambang Triatmojo', 'Zahra Amalia', 'biodata', false, false],
        ['Farhan Ramadhan', 'Ummu Kultsum', 'nadhor', true, false],
        ['Galih Prasetyo', 'Intan Permatasari', 'khitbah', true, false],
        ['Taufik Hidayat', 'Rahma Lestari', 'akad', true, true],
        ['Wildan Firdaus', 'Maryam Luthfiah', 'akad', true, true],
        ['Fikri Maulidan', 'Salma Khairunnisa', 'biodata', false, false],
    ];

    /** @var array<string, User> */
    private array $people = [];

    public function run(): void
    {
        $this->seedRoles();
        $moderators = $this->seedModerators();
        $userRole = Role::firstOrCreate(['name' => 'candidate']);
        $this->seedParticipants($userRole, $moderators['hasan@zawjan.id']);
        $rooms = $this->seedInterests();
        $this->seedReports($rooms, $moderators['lina@zawjan.id']);
        $this->seedAuditLog($moderators);
    }

    private function seedRoles(): void
    {
        foreach (self::ROLES as $name => $profile) {
            $role = Role::updateOrCreate(['name' => $name], [
                'label' => $profile['label'],
                'tier' => $profile['tier'],
                'description' => $profile['description'],
                'scope' => $profile['scope'],
                'is_moderator' => true,
            ]);

            // Only fill an empty matrix: never overwrite changes made in the panel.
            if ($role->permissions()->doesntExist()) {
                foreach ($profile['permissions'] as $permission) {
                    $role->permissions()->create(['permission' => $permission]);
                }
            }
        }
    }

    /** @return array<string, User> */
    private function seedModerators(): array
    {
        $result = [];

        foreach (self::MODERATORS as [$email, $name, $role, $gender]) {
            $result[$email] = User::updateOrCreate(['email' => $email], [
                'role_id' => Role::where('name', $role)->value('id'),
                'name' => $name,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'phone_number' => '0811'.str_pad((string) (count($result) + 1), 8, '0', STR_PAD_LEFT),
                'is_verified' => true,
                'age' => '35',
                'location' => 'Bandung',
                'gender' => User::PANEL_GENDER[$gender],
            ]);
        }

        return $result;
    }

    private function seedParticipants(Role $userRole, User $reviewer): void
    {
        foreach (self::PARTICIPANTS as $i => [$name, $gender, $age, $city, $daysAgo, $state]) {
            $pending = str_starts_with($state, 'pending') || $state === 'reupload';
            $user = User::firstOrCreate(['email' => Str::slug($name, '.').'@zawjan.test'], [
                'role_id' => $userRole->id,
                'name' => $name,
                'password' => Hash::make('password'),
                'email_verified_at' => now(),
                'phone_number' => '0812'.str_pad((string) (1000 + $i), 8, '0', STR_PAD_LEFT),
                'is_verified' => ! $pending,
                'age' => (string) $age,
                'location' => $city,
                'gender' => User::PANEL_GENDER[$gender],
                'is_blocked' => $state === 'banned',
                'suspended_until' => $state === 'suspended' ? now()->addDays(7) : null,
                'warning_count' => match ($state) {
                    'warning' => 1, 'suspended' => 2, 'banned' => 3, default => 0,
                },
            ]);

            if ($user->wasRecentlyCreated) {
                $registered = Carbon::now()->subDays($daysAgo)->subHours($i % 9);
                $user->forceFill(['created_at' => $registered, 'updated_at' => $registered])->save();
            }

            $this->people[$name] = $user;

            $kycStatus = match (true) {
                str_starts_with($state, 'pending') => 'pending',
                $state === 'reupload' => 'reupload',
                default => 'approved',
            };

            $kyc = KycVerification::firstOrCreate(['user_id' => $user->id], [
                'NIK' => '32'.str_pad((string) (73010000000000 + $i * 7919), 14, '0', STR_PAD_LEFT),
                'ktp_url' => "kyc/ktp/{$user->id}.jpg",
                'selfie_photo_url' => "kyc/selfie/{$user->id}.jpg",
                'status' => $kycStatus,
                'is_priority' => $state === 'pending-priority',
                'ocr_score' => 88 + ($i % 11),
                'liveness_score' => 90 + ($i % 10),
                'face_match_score' => 86 + ($i % 13),
                'reviewed_by' => $kycStatus === 'pending' ? null : $reviewer->id,
                'reviewed_at' => $kycStatus === 'pending' ? null : $user->created_at->copy()->addHours(6),
                'review_note' => $state === 'reupload' ? 'Foto KTP buram, diminta unggah ulang dokumen.' : null,
            ]);

            if ($kyc->wasRecentlyCreated) {
                $kyc->forceFill(['created_at' => $user->created_at, 'updated_at' => $user->created_at])->save();
            }
        }
    }

    /** @return array<string, ChatRoom> keyed by "sender|receiver" */
    private function seedInterests(): array
    {
        $wali = User::firstOrCreate(['email' => 'wali.contoh@zawjan.test'], [
            'role_id' => Role::firstOrCreate(['name' => 'guardian'])->id,
            'name' => 'Bpk. Abdul Karim (Wali)',
            'password' => Hash::make('password'),
            'email_verified_at' => now(),
            'phone_number' => '081300000001',
            'is_verified' => true,
            'age' => '52',
            'location' => 'Bandung',
        ]);
        // Upstream schema: a guardian row links the wali to one ward (the first pair's akhwat).
        Guardian::firstOrCreate(['user_id' => $wali->id, 'ward_user_id' => $this->people[self::INTERESTS[0][1]]->id]);

        $rooms = [];

        foreach (self::INTERESTS as $i => [$senderName, $receiverName, $stage, $waliApproved, $akad]) {
            $sender = $this->people[$senderName];
            $receiver = $this->people[$receiverName];
            $approved = now()->subDays(20 - $i);

            $interest = Interest::firstOrCreate(
                ['sender_id' => $sender->id, 'receiver_id' => $receiver->id],
                [
                    'status' => 'LANJUT',
                    'stage' => $stage,
                    'akad_at' => $akad ? now()->startOfMonth()->addDays($i % 5) : null,
                    'sender_approved_at' => $approved,
                    'receiver_approved_at' => $approved,
                    'sender_guardian_approved_at' => $waliApproved ? $approved : null,
                    'receiver_guardian_approved_at' => $waliApproved ? $approved : null,
                ],
            );

            if ($stage !== 'biodata') {
                $rooms["{$senderName}|{$receiverName}"] = ChatRoom::firstOrCreate(
                    ['interest_id' => $interest->id],
                    ['status' => 'unlocked'],
                );
            }
        }

        return $rooms;
    }

    /** @param  array<string, ChatRoom>  $rooms */
    private function seedReports(array $rooms, User $handler): void
    {
        $tickets = [
            [
                'reporter' => 'Salma Khairunnisa', 'reported' => 'Hendra Gunawan', 'room' => 'Hendra Gunawan|Salma Khairunnisa',
                'reason' => 'Akun terlapor berkali-kali meminta ID Telegram dan nomor WhatsApp pribadi sebelum tahap Nadhor dan tanpa izin moderator pendamping.',
                'category' => 'Kontak Pribadi', 'urgency' => 'kritis', 'status' => 'open', 'minutesAgo' => 25, 'evidence' => true,
                'messages' => [
                    ['Hendra Gunawan', 'Ukhti boleh minta nomor WA-nya biar lebih leluasa ngobrolnya tanpa lewat grup ini?'],
                    ['Hendra Gunawan', 'Kirim aja ke kosong delapan satu dua sembilan sembilan tiga tiga empat lima...'],
                ],
            ],
            [
                'reporter' => 'Aisyah Rahmah', 'reported' => 'Fikri Maulidan', 'room' => null,
                'reason' => 'Terlapor meminta transfer dana dengan alasan biaya perjalanan untuk Nadhor.',
                'category' => 'Penipuan Finansial', 'urgency' => 'kritis', 'status' => 'open', 'minutesAgo' => 50, 'evidence' => false,
            ],
            [
                'reporter' => 'Nadia Putri', 'reported' => 'Rian Aditya', 'room' => 'Rian Aditya|Nadia Putri',
                'reason' => "Candaan bernada menggoda di luar batas adab ta'aruf.",
                'category' => 'Adab Berbicara', 'urgency' => 'tinggi', 'status' => 'open', 'minutesAgo' => 60, 'evidence' => false,
                'messages' => [['Rian Aditya', 'Ukhti makin manis aja kalau lagi serius jawab pertanyaan, hehe.']],
            ],
            [
                'reporter' => 'Hana Zulaikha', 'reported' => 'Rizal Hidayat', 'room' => 'Rizal Hidayat|Hana Zulaikha',
                'reason' => 'Terlapor menggunakan kata-kata merendahkan saat sesi tanya jawab bersama pendamping.',
                'category' => 'Adab Berbicara', 'urgency' => 'sedang', 'status' => 'investigation', 'minutesAgo' => 120, 'evidence' => false,
                'messages' => [['Rizal Hidayat', 'Pertanyaan antum nggak penting, buang waktu saja.']],
            ],
            [
                'reporter' => 'Intan Permatasari', 'reported' => 'Yusuf Baihaqi', 'room' => null,
                'reason' => "Foto profil terdeteksi tidak memenuhi kriteria (pose dan latar tidak sesuai panduan foto syar'i).",
                'category' => 'Foto Avatar', 'urgency' => 'rendah', 'status' => 'investigation', 'minutesAgo' => 240, 'evidence' => true,
            ],
            // Already handled (history)
            [
                'reporter' => 'Zahra Amalia', 'reported' => 'Maryam Luthfiah', 'room' => null,
                'reason' => "Bercanda berlebihan di ruang ta'aruf sebelumnya.",
                'category' => 'Adab Berbicara', 'urgency' => 'sedang', 'status' => 'resolved', 'minutesAgo' => 4000, 'evidence' => false,
                'sanction' => 'warning', 'note' => 'Teguran tingkat 1: bercanda berlebihan di ruang ta\'aruf.',
            ],
            [
                'reporter' => 'Ummu Kultsum', 'reported' => 'Galih Prasetyo', 'room' => null,
                'reason' => 'Dugaan akun ganda.',
                'category' => 'Akun Palsu', 'urgency' => 'rendah', 'status' => 'dismissed', 'minutesAgo' => 6000, 'evidence' => false,
                'note' => 'Tidak terbukti: akun terverifikasi KYC dan wali.',
            ],
        ];

        foreach ($tickets as $t) {
            $room = $t['room'] ? ($rooms[$t['room']] ?? null) : null;
            $closed = in_array($t['status'], ['resolved', 'dismissed'], true);

            $report = UserReport::firstOrCreate(
                ['reporter_id' => $this->people[$t['reporter']]->id, 'reported_id' => $this->people[$t['reported']]->id, 'reason' => $t['reason']],
                [
                    'category' => $t['category'],
                    'urgency' => $t['urgency'],
                    'status' => $t['status'],
                    'chat_room_id' => $room?->id,
                    'evidence_url' => $t['evidence'] ? 'reports/evidence/'.Str::slug($t['category']).'.png' : null,
                    'sanction' => $t['sanction'] ?? null,
                    'resolution_note' => $t['note'] ?? null,
                    'handled_by' => $closed ? $handler->id : null,
                    'resolved_at' => $closed ? now()->subMinutes($t['minutesAgo'] - 60) : null,
                ],
            );

            if ($report->wasRecentlyCreated) {
                $at = now()->subMinutes($t['minutesAgo']);
                $report->forceFill(['created_at' => $at, 'updated_at' => $at])->save();
            }

            foreach ($t['messages'] ?? [] as $j => [$author, $content]) {
                if ($room) {
                    $message = Message::firstOrCreate(
                        ['room_id' => $room->id, 'sender_id' => $this->people[$author]->id, 'content' => $content],
                    );

                    if ($message->wasRecentlyCreated) {
                        $at = now()->subMinutes($t['minutesAgo'] + 10 - $j * 2);
                        $message->forceFill(['created_at' => $at, 'updated_at' => $at])->save();
                    }
                }
            }
        }
    }

    /** @param  array<string, User>  $moderators */
    private function seedAuditLog(array $moderators): void
    {
        $entries = [
            ['hasan@zawjan.id', 'kyc.approved', 'menyetujui verifikasi KYC', 'Fajar Maulana', 50],
            ['ridwan@zawjan.id', 'taaruf.nadhor_scheduled', 'menjadwalkan Nadhor tatap muka untuk 1 pasangan', 'Rizal Hidayat', 120],
            ['lina@zawjan.id', 'user.suspended', 'menangguhkan akun selama 7 hari', 'Hendra Gunawan', 300],
            ['lina@zawjan.id', 'user.banned', 'memblokir akun (penipuan finansial berulang)', 'Fikri Maulidan', 900],
            ['hasan@zawjan.id', 'kyc.reupload', 'meminta unggah ulang dokumen', 'Rizky Kurniawan', 1500],
            ['sari@zawjan.id', 'role.matrix_updated', 'memperbarui matriks hak akses', null, 2000],
        ];

        foreach ($entries as [$email, $action, $description, $subjectName, $minutesAgo]) {
            $actor = $moderators[$email];
            $subject = $subjectName ? $this->people[$subjectName] : null;

            $log = AuditLog::firstOrCreate(
                ['actor_id' => $actor->id, 'action' => $action, 'subject_id' => $subject?->id],
                [
                    'subject_type' => $subject?->getMorphClass(),
                    'description' => $description,
                    'ip_address' => '127.0.0.1',
                    'meta' => ['seeded' => true],
                ],
            );

            if ($log->wasRecentlyCreated) {
                $at = now()->subMinutes($minutesAgo);
                $log->forceFill(['created_at' => $at, 'updated_at' => $at])->save();
            }
        }
    }
}
