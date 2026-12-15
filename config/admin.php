<?php

/*
| Moderator panel settings.
|
| Moderators sign in with their own account from the `users` table (guard `admin`);
| only roles with `is_moderator = true` may enter. `permissions` is the fixed catalogue
| used by the "Hak Akses & Keamanan" matrix and the `admin.can:<key>` middleware.
| `super_admin` always holds every permission.
*/

return [
    'permissions' => [
        'dashboard' => ['label' => 'Akses Dashboard Utama & Metrik Makro', 'description' => "Tinjauan statistik pendaftaran, antrean verifikasi, dan status ta'aruf"],
        'kyc_view' => ['label' => 'Akses Verifikasi Dokumen KTP / Paspor & Foto Selfie', 'description' => 'Pemeriksaan OCR NIK, kesesuaian wajah asli vs biodata form'],
        'kyc_decide' => ['label' => 'Persetujuan & Penolakan Berkas KYC', 'description' => "Otoritas pemberian lencana 'Verified Syar'i' atau permintaan resubmit"],
        'chat_companion' => ['label' => "Pendampingan Ruang Chat Ta'aruf (Mahram Pihak Ketiga)", 'description' => 'Hak membaca dan memoderasi pesan antara ikhwan dan akhwat'],
        'nadhor' => ['label' => 'Penjadwalan Pertemuan Nadhor & Kontak Wali Nasab', 'description' => 'Konfirmasi tatap muka dengan wali calon akhwat serta penentuan saksi'],
        'reports' => ['label' => 'Review Tiket Laporan & Forensik Investigasi Aduan', 'description' => 'Akses transkrip laporan pelecehan kata, akun palsu, atau pemerasan'],
        'sanctions' => ['label' => 'Eksekusi Sanksi Suspend Akun Sementara & Banned Permanen', 'description' => 'Pemberlakuan pembatasan akses instan dan pemblokiran NIK/No. HP'],
        'rbac' => ['label' => 'Manajemen Role, Konfigurasi RBAC & API Gatekeeper', 'description' => 'Pemberian akses staf baru, reset 2FA, perubahan rule firewall'],
    ],

    // Display-only security parameters on the "Hak Akses & Keamanan" page.
    'security' => [
        'session_timeout' => env('ADMIN_SESSION_TIMEOUT', '12 Jam'),
        'two_factor' => 'Wajib Semua Role',
        'ip_whitelist' => env('ADMIN_IP_WHITELIST', '182.253.11.20/24'),
        'rate_limit' => '120 req / menit',
    ],

    // Daily manual-review quota shown on the dashboard (NFR-06).
    'kyc_review_hours' => 12,
];
