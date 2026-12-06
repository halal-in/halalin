<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Laporan Pengguna. Front-end only: dummy tickets until user_reports is wired up.
 */
class ReportController extends Controller
{
    /** Higher number = more urgent (FR-18: reports sorted by danger level). */
    private const URGENCY_RANK = ['kritis' => 4, 'tinggi' => 3, 'sedang' => 2, 'rendah' => 1];

    public function __invoke(): Response
    {
        $tickets = collect([
            [
                'id' => 'REP-4028', 'title' => 'Kata-kata Tidak Sopan dalam Sesi Tanya Jawab Syar\'i', 'urgency' => 'sedang',
                'status' => 'investigation', 'time' => '2j lalu', 'category' => 'Adab Berbicara', 'room' => 'CHAT-3990', 'sla' => '3j 10m',
                'companion' => 'Ustazah Laila F.',
                'reporter' => ['id' => 'Z-1892', 'name' => 'Ikhwan', 'gender' => 'ikhwan', 'initials' => 'IK', 'credible' => 92, 'anonymous' => true],
                'reported' => ['id' => 'Z-1934', 'name' => 'Rian A.', 'gender' => 'ikhwan', 'initials' => 'RA', 'warnings' => 1, 'identity' => 'KTP Sah / KYC Valid', 'waliContact' => 'Tercatat (+62 856-****-1180)'],
                'chronology' => 'Terlapor menggunakan kata-kata merendahkan saat sesi tanya jawab bersama pendamping.',
                'transcript' => [
                    ['kind' => 'message', 'author' => 'Rian A.', 'time' => '20:02 WIB', 'text' => 'Pertanyaan antum nggak penting, buang waktu saja.', 'flagged' => false],
                    ['kind' => 'system', 'text' => 'Peringatan Sistem: Bahasa merendahkan terdeteksi pada sesi pendampingan.', 'source' => '20:02 WIB - Algoritma Zawjan Sentinel'],
                ],
                'attachment' => false,
            ],
            [
                'id' => 'REP-4029', 'title' => 'Indikasi Tukar Nomor WhatsApp Dini di Chat Ta\'aruf', 'urgency' => 'kritis',
                'status' => 'urgent', 'time' => '25m lalu', 'category' => 'Kontak Pribadi', 'room' => 'CHAT-4029', 'sla' => '35m',
                'companion' => 'Ustaz Ridwan M.A.',
                'reporter' => ['id' => 'Z-2041', 'name' => 'Siti K.', 'gender' => 'akhwat', 'initials' => 'SK', 'credible' => 100, 'anonymous' => true],
                'reported' => ['id' => 'Z-1097', 'name' => 'Hendra G.', 'gender' => 'ikhwan', 'initials' => 'HG', 'warnings' => 0, 'identity' => 'KTP Sah / KYC Valid', 'waliContact' => 'Tercatat (+62 813-****-9921)'],
                'chronology' => 'Akun terlapor berkali-kali meminta ID Telegram dan nomor WhatsApp pribadi sebelum tahap Nadhor dan tanpa izin moderator pendamping.',
                'transcript' => [
                    ['kind' => 'message', 'author' => 'Hendra G.', 'time' => '10:14 WIB', 'text' => 'Ukhti boleh minta nomor WA-nya biar lebih leluasa ngobrolnya tanpa lewat grup ini?', 'flagged' => false],
                    ['kind' => 'system', 'text' => 'Peringatan Sistem: Berbagi kontak pribadi di luar ruang pengawasan moderator melanggar adab ta\'aruf Zawjan (Pasal 4 Ayat 2).', 'source' => '10:15 WIB - Algoritma Zawjan Sentinel'],
                    ['kind' => 'message', 'author' => 'Hendra G. (Upaya Bypass)', 'time' => '10:16 WIB', 'text' => 'Kirim aja ke kosong delapan satu dua sembilan sembilan tiga tiga empat lima...', 'flagged' => true],
                ],
                'attachment' => true,
            ],
            [
                'id' => 'REP-4025', 'title' => 'Profil Foto Tidak Sesuai Kriteria Syar\'i', 'urgency' => 'rendah',
                'status' => 'investigation', 'time' => '4j lalu', 'category' => 'Foto Avatar', 'room' => null, 'sla' => '1h 2j',
                'companion' => null,
                'reporter' => ['id' => null, 'name' => 'Sistem Otomatis AI', 'gender' => null, 'initials' => 'AI', 'credible' => null, 'anonymous' => false],
                'reported' => ['id' => 'Z-1102', 'name' => 'Yusuf B.', 'gender' => 'ikhwan', 'initials' => 'YB', 'warnings' => 0, 'identity' => 'KTP Sah / KYC Valid', 'waliContact' => 'Tercatat (+62 812-****-0045)'],
                'chronology' => 'Foto profil terdeteksi tidak memenuhi kriteria (pose dan latar tidak sesuai panduan foto syar\'i).',
                'transcript' => [],
                'attachment' => true,
            ],
            [
                'id' => 'REP-4027', 'title' => 'Meminta Transfer Uang untuk Biaya Nadhor', 'urgency' => 'kritis',
                'status' => 'urgent', 'time' => '50m lalu', 'category' => 'Penipuan Finansial', 'room' => 'CHAT-4011', 'sla' => '1j 05m',
                'companion' => 'Ustaz Ridwan M.A.',
                'reporter' => ['id' => 'Z-2010', 'name' => 'Aisyah R.', 'gender' => 'akhwat', 'initials' => 'AR', 'credible' => 98, 'anonymous' => false],
                'reported' => ['id' => 'Z-1988', 'name' => 'Fikri M.', 'gender' => 'ikhwan', 'initials' => 'FM', 'warnings' => 2, 'identity' => 'KTP Sah / KYC Valid', 'waliContact' => 'Belum tercatat'],
                'chronology' => 'Terlapor meminta transfer dana dengan alasan biaya perjalanan untuk Nadhor.',
                'transcript' => [
                    ['kind' => 'message', 'author' => 'Fikri M.', 'time' => '09:40 WIB', 'text' => 'Bisa bantu transfer dulu untuk tiket ke Bandung? Nanti saya ganti.', 'flagged' => true],
                ],
                'attachment' => false,
            ],
            [
                'id' => 'REP-4026', 'title' => 'Bercanda Berlebihan di Ruang Ta\'aruf', 'urgency' => 'tinggi',
                'status' => 'urgent', 'time' => '1j lalu', 'category' => 'Adab Berbicara', 'room' => 'CHAT-4002', 'sla' => '2j',
                'companion' => 'Ustazah Laila F.',
                'reporter' => ['id' => 'Z-1950', 'name' => 'Nadia P.', 'gender' => 'akhwat', 'initials' => 'NP', 'credible' => 95, 'anonymous' => false],
                'reported' => ['id' => 'Z-1951', 'name' => 'Rizal H.', 'gender' => 'ikhwan', 'initials' => 'RH', 'warnings' => 0, 'identity' => 'KTP Sah / KYC Valid', 'waliContact' => 'Tercatat (+62 811-****-7720)'],
                'chronology' => 'Candaan bernada menggoda di luar batas adab ta\'aruf.',
                'transcript' => [],
                'attachment' => false,
            ],
        ])->sortByDesc(fn (array $t) => self::URGENCY_RANK[$t['urgency']])->values();

        return Inertia::render('admin/reports', [
            'stats' => [
                ['key' => 'open', 'label' => 'Tiket Terbuka', 'value' => '5', 'unit' => 'Kasus', 'note' => null, 'share' => null],
                ['key' => 'done', 'label' => 'Selesai Bulan Ini', 'value' => '38', 'unit' => 'Kasus Ditangani', 'note' => '+14% efisiensi penyelesaian', 'share' => null],
                ['key' => 'response', 'label' => 'Rata-rata Respon', 'value' => '42', 'unit' => 'Menit', 'note' => 'Target SLA: < 60 menit', 'share' => null],
                ['key' => 'top', 'label' => 'Pelanggaran Terbanyak', 'value' => 'Tukar Kontak Luar App', 'unit' => null, 'note' => '62% dari total insiden', 'share' => 62],
            ],
            // Open-ticket tab counts are derived from `tickets` on the page.
            'closedTotal' => 142,
            'tickets' => $tickets->all(),
        ]);
    }
}
