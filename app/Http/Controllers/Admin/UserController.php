<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manajemen Pengguna. Front-end only: dummy data until the users table is wired up.
 */
class UserController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('admin/users', [
            'stats' => [
                ['label' => 'Total Terdaftar', 'value' => '1,842', 'note' => '+12 pekan ini', 'icon' => 'users', 'tone' => 'plain'],
                ['label' => 'Ikhwan', 'value' => '980', 'note' => '53.2%', 'icon' => 'male', 'tone' => 'green'],
                ['label' => 'Akhwat', 'value' => '862', 'note' => '46.8%', 'icon' => 'female', 'tone' => 'amber'],
                ['label' => 'Akun Aktif', 'value' => '1,620', 'note' => '87.9%', 'icon' => 'check', 'tone' => 'green'],
                ['label' => "Proses Ta'aruf", 'value' => '134', 'note' => '67 Pasang', 'icon' => 'chat', 'tone' => 'green'],
                ['label' => 'Ditangguhkan', 'value' => '16', 'note' => 'Tinjauan', 'icon' => 'gavel', 'tone' => 'red'],
            ],
            'totalUsers' => 1842,
            'users' => [
                [
                    'id' => 'Z-1092', 'name' => 'Fajar Maulana', 'gender' => 'ikhwan', 'age' => 29, 'city' => 'Jakarta Selatan',
                    'kyc' => ['status' => 'verified', 'label' => 'KYC Terverifikasi'],
                    'wali' => ['status' => 'connected', 'label' => 'Wali Tersambung'],
                    'account' => ['status' => 'active', 'label' => 'Aktif Penuh'],
                    'taaruf' => ['title' => 'Fatimah Z.', 'subtitle' => "Ruang Ta'aruf #TR-881", 'tone' => 'room'],
                    'registered' => '12 Jan 2024', 'lastSeen' => 'Online 14 mnt lalu',
                    'note' => "Ta'aruf berjalan sesuai adab. Wali (ayah) aktif memantau ruang #TR-881.",
                    'action' => 'detail',
                ],
                [
                    'id' => 'Z-1093', 'name' => 'Annisa Tri Handayani', 'gender' => 'akhwat', 'age' => 25, 'city' => 'Bandung',
                    'kyc' => ['status' => 'verified', 'label' => 'KYC Terverifikasi'],
                    'wali' => ['status' => 'confirmed', 'label' => 'Wali Telah Dikonfirmasi'],
                    'account' => ['status' => 'active', 'label' => 'Aktif Penuh'],
                    'taaruf' => ['title' => 'Tukar Biodata', 'subtitle' => 'Menunggu persetujuan nazhar', 'tone' => 'plain'],
                    'registered' => '18 Feb 2024', 'lastSeen' => 'Online 2 jam lalu',
                    'note' => 'Biodata lengkap. Menunggu jadwal nazhar dari pihak ikhwan.',
                    'action' => 'detail',
                ],
                [
                    'id' => 'Z-1094', 'name' => 'Dimas Pratama', 'gender' => 'ikhwan', 'age' => 32, 'city' => 'Surabaya',
                    'kyc' => ['status' => 'pending', 'label' => 'Pending Review KTP'],
                    'wali' => ['status' => 'unreached', 'label' => 'Wali Belum Dihubungi'],
                    'account' => ['status' => 'review', 'label' => 'Menunggu Review'],
                    'taaruf' => ['title' => 'Belum Memulai', 'subtitle' => null, 'tone' => 'muted'],
                    'registered' => 'Kemarin, 21:10', 'lastSeen' => 'Online 5 jam lalu',
                    'note' => 'Berkas KTP baru diunggah, belum ditinjau tim KYC.',
                    'action' => 'review',
                ],
                [
                    'id' => 'Z-1095', 'name' => 'Maryam Luthfiah', 'gender' => 'akhwat', 'age' => 27, 'city' => 'Yogyakarta',
                    'kyc' => ['status' => 'verified', 'label' => 'KYC Terverifikasi'],
                    'wali' => ['status' => 'verified', 'label' => 'Wali Terverifikasi'],
                    'account' => ['status' => 'warning', 'label' => 'Peringatan 1x'],
                    'taaruf' => ['title' => 'Mencari Rekomendasi', 'subtitle' => 'Pelanggaran adab minor chat', 'tone' => 'warning'],
                    'registered' => '04 Mar 2024', 'lastSeen' => 'Online 30 mnt lalu',
                    'note' => 'Teguran tingkat 1: bercanda berlebihan di ruang ta\'aruf sebelumnya.',
                    'action' => 'detail',
                ],
                [
                    'id' => 'Z-1096', 'name' => 'Rizky Kurniawan', 'gender' => 'ikhwan', 'age' => 30, 'city' => 'Medan',
                    'kyc' => ['status' => 'rejected', 'label' => 'Ditolak: Foto Blur'],
                    'wali' => ['status' => 'unverified', 'label' => 'Belum Terverifikasi'],
                    'account' => ['status' => 'reupload', 'label' => 'Upload Ulang'],
                    'taaruf' => ['title' => 'Dibekukan Sementara', 'subtitle' => null, 'tone' => 'muted'],
                    'registered' => '28 Feb 2024', 'lastSeen' => 'Kemarin, 19:40',
                    'note' => 'Foto KTP buram, diminta unggah ulang dokumen.',
                    'action' => 'detail',
                ],
                [
                    'id' => 'Z-1097', 'name' => 'Hendra Gunawan', 'gender' => 'ikhwan', 'age' => 35, 'city' => 'Bekasi',
                    'kyc' => ['status' => 'verified', 'label' => 'KYC Terverifikasi'],
                    'wali' => ['status' => 'valid', 'label' => 'Wali Sah Valid'],
                    'account' => ['status' => 'suspended', 'label' => 'Suspend (7 Hari)'],
                    'taaruf' => ['title' => "Akses Ta'aruf Dicabut", 'subtitle' => 'Mencoba kontak pribadi dini', 'tone' => 'danger'],
                    'registered' => '15 Des 2023', 'lastSeen' => 'Dibekukan kemarin',
                    'note' => 'Suspend 7 hari: meminta nomor WhatsApp di luar pengawasan (#REP-4029).',
                    'action' => 'detail',
                ],
            ],
        ]);
    }
}
