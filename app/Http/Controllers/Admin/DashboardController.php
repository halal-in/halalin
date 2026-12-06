<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Front-end only: every value below is dummy data. Replace with real
 * queries (User, KycVerification, UserReport, ChatRoom) once the backend is wired up.
 */
class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('admin/dashboard', [
            'stats' => [
                ['label' => 'Pendaftar Baru', 'value' => '153', 'pill' => '+12%', 'pillTone' => 'up', 'icon' => 'users', 'tone' => 'deep'],
                ['label' => 'KYC Pending', 'value' => '12', 'pill' => 'Perlu Review', 'pillTone' => 'warning', 'icon' => 'id-card', 'tone' => 'amber'],
                ['label' => 'Laporan', 'value' => '5', 'pill' => '2 Kritis', 'pillTone' => 'danger', 'icon' => 'flag', 'tone' => 'red'],
                ['label' => "Ta'aruf Aktif", 'value' => '67', 'pill' => '+8 pasang', 'pillTone' => 'up', 'icon' => 'heart', 'tone' => 'green'],
            ],
            'growth' => [
                'verifiedPhone' => 98,
                'ranges' => $this->growthRanges(),
            ],
            'taarufStages' => [
                ['label' => 'Pengajuan & Tukar Biodata', 'pairs' => 28, 'color' => 'blue'],
                ['label' => 'Tanya Jawab (Grup Moderator)', 'pairs' => 19, 'color' => 'green'],
                ['label' => 'Nadhor & Temu Wali', 'pairs' => 14, 'color' => 'amber'],
                ['label' => 'Khitbah / Menuju Akad', 'pairs' => 6, 'color' => 'deep'],
            ],
            'taarufSummary' => ['akadThisMonth' => 3, 'averageDays' => 34],
            'activities' => [
                ['initials' => 'AF', 'actor' => 'Ahmad Fauzi (JKT)', 'text' => 'mengajukan pertukaran biodata dengan Fatimah Z.', 'time' => '4 menit lalu', 'tag' => 'Tukar CV', 'tone' => 'green'],
                ['initials' => 'UR', 'actor' => 'Ust. Ridwan (Moderator)', 'text' => 'menjadwalkan Nadhor tatap muka untuk 1 pasangan.', 'time' => '18 menit lalu', 'tag' => 'Jadwal Nadhor', 'tone' => 'green'],
                ['initials' => 'NH', 'actor' => 'Nurul Hidayati', 'text' => 'melengkapi kontak persetujuan & nomor telepon wali syar\'i.', 'time' => '45 menit lalu', 'tag' => 'Verifikasi Wali', 'tone' => 'amber'],
                ['initials' => null, 'actor' => 'Sistem', 'text' => 'mendeteksi indikasi tukar kontak whatsapp dini pada ruang obrolan #Chat-4029.', 'time' => '1 jam lalu', 'tag' => 'Peringatan Otomatis', 'tone' => 'red'],
            ],
            'kycRequests' => [
                ['id' => 'Z-2101', 'name' => 'Bambang Triatmojo', 'detail' => 'Foto KTP & Selfie Syar\'i Cocok'],
                ['id' => 'Z-2102', 'name' => 'Dewi Kartika Ningrum', 'detail' => 'Data NIK & Nama Sesuai Dokumen'],
            ],
            'reportRequests' => [
                ['id' => 'U-9812', 'title' => 'Laporan Akun #U-9812', 'detail' => 'Pelapor: "Bahasa kurang sopan di bio"', 'priority' => true],
            ],
            'kycReviewHours' => 12,
        ]);
    }

    /**
     * Registrations per period, split ikhwan/akhwat, for the three chart ranges.
     *
     * @return list<array<string, mixed>>
     */
    private function growthRanges(): array
    {
        $today = Carbon::today()->locale('id');

        $week = collect(range(6, 0))->map(fn (int $d) => $d === 0
            ? 'Hari Ini'
            : $today->copy()->subDays($d)->translatedFormat('D'));

        $month = collect([28, 21, 14, 7, 1, 0])->map(fn (int $d) => $d === 0
            ? 'Hari Ini'
            : $today->copy()->subDays($d)->translatedFormat('d M'));

        return [
            [
                'key' => '7d', 'label' => '7 Hari', 'labels' => $week->all(),
                'ikhwan' => [3, 4, 2, 5, 3, 4, 5], 'akhwat' => [2, 3, 2, 2, 3, 2, 2],
                'totals' => ['ikhwan' => 26, 'akhwat' => 16], 'average' => 6.0,
            ],
            [
                'key' => '30d', 'label' => '30 Hari', 'labels' => $month->all(),
                'ikhwan' => [2, 9, 13, 18, 14, 22], 'akhwat' => [1, 5, 4, 12, 7, 14],
                'totals' => ['ikhwan' => 89, 'akhwat' => 64], 'average' => 5.1,
            ],
            [
                'key' => 'month', 'label' => 'Bulan Ini', 'labels' => ['Pekan 1', 'Pekan 2', 'Pekan 3', 'Pekan 4'],
                'ikhwan' => [14, 19, 17, 23], 'akhwat' => [9, 12, 15, 13],
                'totals' => ['ikhwan' => 73, 'akhwat' => 49], 'average' => 4.4,
            ],
        ];
    }
}
