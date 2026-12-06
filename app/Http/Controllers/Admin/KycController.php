<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Verifikasi KYC. Front-end only: dummy queue until kyc_verifications is wired up.
 */
class KycController extends Controller
{
    public function __invoke(): Response
    {
        $code = 'Zawjan - '.Carbon::today()->format('d/m/y');

        $checklist = fn (bool $allPassed = true) => [
            ['key' => 'ktp', 'label' => 'Dokumen KTP Asli & Terbaca Jelas', 'description' => 'Bukan fotokopi hitam putih, sudut tidak terpotong, hologram tampak.', 'checked' => $allPassed],
            ['key' => 'selfie', 'label' => 'Selfie Syar\'i Sesuai Kriteria Zawjan', 'description' => 'Pakaian menutup aurat, wajah jelas tanpa masker/kacamata hitam tebal.', 'checked' => $allPassed],
            ['key' => 'nik', 'label' => 'NIK Valid & Bebas Dari Rekam Buruk', 'description' => 'Tidak terdaftar dalam daftar hitam penipuan / pelecehan ta\'aruf.', 'checked' => $allPassed],
            ['key' => 'age', 'label' => 'Usia Memenuhi Syarat Minimal Ta\'aruf (>21 Thn)', 'description' => 'Calon mempelai telah matang secara regulasi sipil & kemandirian.', 'checked' => $allPassed],
        ];

        return Inertia::render('admin/kyc', [
            'shift' => 'Shift Pagi',
            // Tab counts and pagination are derived from this list on the page.
            'applicants' => array_merge([
                [
                    'id' => 'Z-2041', 'name' => 'Ahmad Zaki Al-Fatih', 'nik' => '3201293849200001', 'gender' => 'ikhwan', 'age' => 28,
                    'city' => 'Jakarta Selatan', 'submitted' => '15m lalu', 'priority' => true, 'tag' => 'Review',
                    'email' => 'ahmad.zaki@email.com', 'phone' => '+62 812-9844-1290',
                    'wali' => ['verified' => true, 'name' => 'Ust. Hasan Basri', 'relation' => 'Ayah Kandung'],
                    'ktp' => ['ocr' => 98, 'nikMatch' => true, 'name' => 'AHMAD ZAKI AL-FATIH', 'birth' => 'Jakarta, 14-08-1996 (28 thn)', 'marital' => 'BELUM KAWIN'],
                    'selfie' => ['liveness' => 99, 'similarity' => 96, 'code' => $code, 'aurat' => 'Menutup Aurat & Sopan', 'manipulation' => 'Negatif (0% Indikasi Filter)'],
                    'checklist' => $checklist(),
                    'audit' => [
                        ['time' => '10:14 WIB', 'title' => 'Pengguna mengunggah berkas KTP & Foto Selfie', 'detail' => 'IP: 182.253.14.88 (Telkomsel Seluler, Jakarta)'],
                        ['time' => '10:15 WIB', 'title' => 'Validasi OCR & Liveness Biometrik Otomatis: Lolos', 'detail' => 'Confidence score 98.4%, tidak ada metadata anomali.'],
                        ['time' => '10:16 WIB', 'title' => 'Wali calon mempelai mengonfirmasi via tautan SMS OTP', 'detail' => 'Ust. Hasan Basri menyetujui pendampingan akun ta\'aruf.'],
                        ['time' => '10:29 WIB', 'title' => 'Berkas dibuka oleh Moderator', 'detail' => 'Sedang dalam tinjauan visual final.'],
                    ],
                ],
                [
                    'id' => 'Z-2042', 'name' => 'Nurul Azizah', 'nik' => '3273184918230004', 'gender' => 'akhwat', 'age' => 24,
                    'city' => 'Bandung', 'submitted' => '30m lalu', 'priority' => true, 'tag' => 'Antrean #2',
                    'email' => 'nurul.azizah@email.com', 'phone' => '+62 857-2210-4471',
                    'wali' => ['verified' => true, 'name' => 'Bpk. Ahmad Sobari', 'relation' => 'Ayah Kandung'],
                    'ktp' => ['ocr' => 95, 'nikMatch' => true, 'name' => 'NURUL AZIZAH', 'birth' => 'Bandung, 02-03-2000 (24 thn)', 'marital' => 'BELUM KAWIN'],
                    'selfie' => ['liveness' => 97, 'similarity' => 93, 'code' => $code, 'aurat' => 'Menutup Aurat & Sopan', 'manipulation' => 'Negatif (0% Indikasi Filter)'],
                    'checklist' => $checklist(false),
                    'audit' => [
                        ['time' => '09:58 WIB', 'title' => 'Pengguna mengunggah berkas KTP & Foto Selfie', 'detail' => 'IP: 36.80.112.5 (IndiHome, Bandung)'],
                        ['time' => '09:59 WIB', 'title' => 'Validasi OCR & Liveness Biometrik Otomatis: Lolos', 'detail' => 'Confidence score 95.1%.'],
                    ],
                ],
                [
                    'id' => 'Z-2043', 'name' => 'Muhammad Faisal', 'nik' => '3578012903920002', 'gender' => 'ikhwan', 'age' => 31,
                    'city' => 'Surabaya', 'submitted' => '1j lalu', 'priority' => false, 'tag' => 'Wali Siap',
                    'email' => 'm.faisal@email.com', 'phone' => '+62 813-3390-1182',
                    'wali' => ['verified' => true, 'name' => 'Bpk. Abdul Karim', 'relation' => 'Paman (Wali Nasab)'],
                    'ktp' => ['ocr' => 91, 'nikMatch' => true, 'name' => 'MUHAMMAD FAISAL', 'birth' => 'Surabaya, 29-03-1993 (31 thn)', 'marital' => 'BELUM KAWIN'],
                    'selfie' => ['liveness' => 94, 'similarity' => 90, 'code' => $code, 'aurat' => 'Menutup Aurat & Sopan', 'manipulation' => 'Negatif (0% Indikasi Filter)'],
                    'checklist' => $checklist(false),
                    'audit' => [
                        ['time' => '09:31 WIB', 'title' => 'Pengguna mengunggah berkas KTP & Foto Selfie', 'detail' => 'IP: 114.124.6.20 (XL, Surabaya)'],
                    ],
                ],
                [
                    'id' => 'Z-2044', 'name' => 'Siti Rahmawati', 'nik' => '3471025501970001', 'gender' => 'akhwat', 'age' => 26,
                    'city' => 'Yogyakarta', 'submitted' => '2j lalu', 'priority' => false, 'tag' => 'Antrean #4',
                    'email' => 'siti.rahma@email.com', 'phone' => '+62 878-1123-9087',
                    'wali' => ['verified' => false, 'name' => 'Belum dihubungi', 'relation' => 'Menunggu tautan OTP'],
                    'ktp' => ['ocr' => 88, 'nikMatch' => false, 'name' => 'SITI RAHMAWATI', 'birth' => 'Yogyakarta, 15-01-1998 (26 thn)', 'marital' => 'BELUM KAWIN'],
                    'selfie' => ['liveness' => 92, 'similarity' => 89, 'code' => $code, 'aurat' => 'Menutup Aurat & Sopan', 'manipulation' => 'Negatif (0% Indikasi Filter)'],
                    'checklist' => $checklist(false),
                    'audit' => [
                        ['time' => '08:47 WIB', 'title' => 'Pengguna mengunggah berkas KTP & Foto Selfie', 'detail' => 'IP: 180.243.9.71 (Telkomsel, Yogyakarta)'],
                        ['time' => '08:48 WIB', 'title' => 'OCR: NIK tidak cocok dengan data Dukcapil', 'detail' => 'Perlu pemeriksaan manual.'],
                    ],
                ],
            ], $this->moreApplicants($code, $checklist(false))),
        ]);
    }

    /**
     * The rest of the dummy queue (pages 2-3), with a shorter audit trail.
     *
     * @param  list<array<string, mixed>>  $checklist
     * @return list<array<string, mixed>>
     */
    private function moreApplicants(string $code, array $checklist): array
    {
        $rows = [
            ['Z-2045', 'Rizal Hakim', '3175041208950003', 'ikhwan', 29, 'Jakarta Timur', '2j lalu', true, 'Review'],
            ['Z-2046', 'Fatimah Zahra', '3204116502990002', 'akhwat', 25, 'Bandung', '2j lalu', true, 'Antrean #6'],
            ['Z-2047', 'Arif Budiman', '3374022107940001', 'ikhwan', 30, 'Semarang', '3j lalu', false, 'Wali Siap'],
            ['Z-2048', 'Hanif Abdullah', '3301051003970004', 'ikhwan', 27, 'Cilacap', '3j lalu', false, 'Antrean #8'],
            ['Z-2049', 'Laila Nur Aini', '3578045409980006', 'akhwat', 26, 'Surabaya', '4j lalu', false, 'Antrean #9'],
            ['Z-2050', 'Yusuf Maulana', '1271031511930002', 'ikhwan', 31, 'Medan', '5j lalu', false, 'Antrean #10'],
            ['Z-2051', 'Ilham Saputra', '6471020804960001', 'ikhwan', 28, 'Balikpapan', '6j lalu', false, 'Antrean #11'],
            ['Z-2052', 'Khadijah Ramadhani', '7371046610000003', 'akhwat', 24, 'Makassar', 'Kemarin', false, 'Antrean #12'],
        ];

        return array_map(fn (array $r) => [
            'id' => $r[0], 'name' => $r[1], 'nik' => $r[2], 'gender' => $r[3], 'age' => $r[4],
            'city' => $r[5], 'submitted' => $r[6], 'priority' => $r[7], 'tag' => $r[8],
            'email' => strtolower(str_replace(' ', '.', $r[1])).'@email.com',
            'phone' => '+62 812-0000-'.substr($r[2], -4),
            'wali' => ['verified' => $r[8] === 'Wali Siap', 'name' => $r[8] === 'Wali Siap' ? 'Bpk. Wali Nasab' : 'Belum dihubungi', 'relation' => $r[8] === 'Wali Siap' ? 'Ayah Kandung' : 'Menunggu tautan OTP'],
            'ktp' => ['ocr' => 93, 'nikMatch' => true, 'name' => strtoupper($r[1]), 'birth' => $r[5].' ('.$r[4].' thn)', 'marital' => 'BELUM KAWIN'],
            'selfie' => ['liveness' => 95, 'similarity' => 91, 'code' => $code, 'aurat' => 'Menutup Aurat & Sopan', 'manipulation' => 'Negatif (0% Indikasi Filter)'],
            'checklist' => $checklist,
            'audit' => [
                ['time' => '08:30 WIB', 'title' => 'Pengguna mengunggah berkas KTP & Foto Selfie', 'detail' => 'Menunggu peninjauan moderator.'],
            ],
        ], $rows);
    }
}
