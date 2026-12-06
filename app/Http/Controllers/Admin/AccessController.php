<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Hak Akses (RBAC) & Keamanan Rute. Front-end only: dummy roles and matrix
 * until the roles table and a permission store are wired up.
 */
class AccessController extends Controller
{
    public function __invoke(): Response
    {
        $all = ['super_admin', 'ustaz', 'reviewer', 'aduan'];

        return Inertia::render('admin/access', [
            'securityStatus' => [
                'label' => 'Aktif & Terlindungi (Middleware Gatekeeper V2.4)',
                'encryption' => 'TLS 1.3 / AES-256-GCM',
                'fail2ban' => 0,
            ],
            'roles' => [
                ['key' => 'super_admin', 'short' => 'Super Admin', 'name' => 'Super Admin / Lead Moderator', 'tier' => 'TIER 01 • OTORITAS MUTLAK', 'accounts' => 3, 'tone' => 'deep', 'description' => 'Konfigurasi sistem mendalam, hapus akun permanen, kelola hak akses RBAC, audit log forensik, dan pemulihan krisis privasi.', 'scope' => 'Semua (100%)'],
                ['key' => 'ustaz', 'short' => 'Ustaz Pendamping', 'name' => 'Ustaz / Pendamping Ta\'aruf', 'tier' => 'TIER 02 • MEDIATOR SYAR\'I', 'accounts' => 12, 'tone' => 'green', 'description' => 'Pendampingan chat ta\'aruf 3-arah, fasilitasi jadwal nadhor & temu wali, nasihat syariah, serta pemberian teguran pelanggaran adab.', 'scope' => 'Interaksi & Konseling'],
                ['key' => 'reviewer', 'short' => 'Reviewer KYC', 'name' => 'Tim Reviewer KYC & Dokumen', 'tier' => 'TIER 03 • VALIDASI IDENTITAS', 'accounts' => 5, 'tone' => 'amber', 'description' => 'Verifikasi keaslian KTP, persetujuan foto profil syar\'i, validasi nomor kontak wali nasab. Dibatasi tanpa akses isi chat privat.', 'scope' => 'Berkas Identitas'],
                ['key' => 'aduan', 'short' => 'Tim Aduan', 'name' => 'Tim Penanganan Aduan', 'tier' => 'TIER 03 • DISIPLIN & KEPATUHAN', 'accounts' => 4, 'tone' => 'red', 'description' => 'Investigasi tiket laporan pelecehan, telaah bukti screenshoot, penerapan sanksi pembekuan sementara hingga suspensi akun permanen.', 'scope' => 'Tiket & Sanksi'],
            ],
            'permissions' => [
                ['key' => 'dashboard', 'label' => 'Akses Dashboard Utama & Metrik Makro', 'description' => 'Tinjauan statistik pendaftaran, antrean verifikasi, dan status ta\'aruf', 'grants' => $all],
                ['key' => 'kyc_view', 'label' => 'Akses Verifikasi Dokumen KTP / Paspor & Foto Selfie', 'description' => 'Pemeriksaan OCR NIK, kesesuaian wajah asli vs biodata form', 'grants' => ['super_admin', 'reviewer']],
                ['key' => 'kyc_decide', 'label' => 'Persetujuan & Penolakan Berkas KYC', 'description' => 'Otoritas pemberian lencana \'Verified Syar\'i\' atau permintaan resubmit', 'grants' => ['super_admin', 'reviewer']],
                ['key' => 'chat_companion', 'label' => 'Pendampingan Ruang Chat Ta\'aruf (Mahram Pihak Ketiga)', 'description' => 'Hak membaca dan memoderasi pesan antara ikhwan dan akhwat', 'grants' => ['super_admin', 'ustaz']],
                ['key' => 'nadhor', 'label' => 'Penjadwalan Pertemuan Nadhor & Kontak Wali Nasab', 'description' => 'Konfirmasi tatap muka dengan wali calon akhwat serta penentuan saksi', 'grants' => ['super_admin', 'ustaz']],
                ['key' => 'reports', 'label' => 'Review Tiket Laporan & Forensik Investigasi Aduan', 'description' => 'Akses transkrip laporan pelecehan kata, akun palsu, atau pemerasan', 'grants' => ['super_admin', 'aduan']],
                ['key' => 'sanctions', 'label' => 'Eksekusi Sanksi Suspend Akun Sementara & Banned Permanen', 'description' => 'Pemberlakuan pembatasan akses instan dan pemblokiran NIK/No. HP', 'grants' => ['super_admin', 'aduan']],
                ['key' => 'rbac', 'label' => 'Manajemen Role, Konfigurasi RBAC & API Gatekeeper', 'description' => 'Pemberian akses staf baru, reset 2FA, perubahan rule firewall', 'grants' => ['super_admin']],
            ],
            'securitySettings' => [
                ['key' => 'session', 'label' => 'Proteksi JWT Session Timeout', 'description' => 'Masa kedaluwarsa sesi token moderator', 'value' => '12 Jam', 'kind' => 'value', 'editable' => true],
                ['key' => '2fa', 'label' => 'Two-Factor Authentication (2FA)', 'description' => 'TOTP Authenticator App / WhatsApp OTP', 'value' => 'Wajib Semua Role', 'kind' => 'pill', 'editable' => false],
                ['key' => 'ip', 'label' => 'IP Whitelist Office Subnet', 'description' => 'CIDR Pembatasan akses konsol moderator', 'value' => '182.253.11.20/24', 'kind' => 'value', 'editable' => false],
                ['key' => 'rate', 'label' => 'Rate Limiting API Gateway', 'description' => 'Pencegahan brute-force & automated scraping', 'value' => '120 req / menit', 'kind' => 'value', 'editable' => false],
            ],
            'auditTrail' => [
                ['icon' => 'kyc', 'title' => 'Verifikasi KYC Disetujui', 'time' => '10:45 WIB', 'actor' => 'Ustazah Sari Hidayah', 'actorId' => 'MOD-01', 'text' => 'menyetujui dokumen KYC & KTP pengguna', 'target' => 'Z-1092', 'tone' => 'plain'],
                ['icon' => 'role', 'title' => 'Eskalasi Role Pengguna', 'time' => '09:30 WIB', 'actor' => 'Ahmad Fauzi', 'actorId' => 'ADM-02', 'text' => 'mengubah peran akun #MOD-08 menjadi', 'target' => 'Tim Aduan & Investigasi', 'tone' => 'red'],
                ['icon' => 'login', 'title' => 'Deteksi Login Lokasi Baru', 'time' => 'Kemarin, 21:15 WIB', 'actor' => null, 'actorId' => null, 'text' => 'Login dari IP baru terdeteksi (Jakarta Barat, 36.80.12.9) untuk akun #ADM-01 • Berhasil diverifikasi melalui Authenticator 2FA.', 'target' => null, 'tone' => 'plain'],
            ],
            'streamId' => 'WS-883',
        ]);
    }
}
