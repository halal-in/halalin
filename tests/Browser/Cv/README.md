# Pengujian CV Ta’aruf

Pengujian mencakup 4 unit test skema kuesioner (Pest/PHPUnit) dan 11 skenario browser (Playwright).

## Persiapan

- PHP CLI 8.4.1+ (seri 8.4 atau 8.5) dan Composer 2.
- Node.js 22.18+ (seri 22) atau 24.11+ (seri 24).
- Ekstensi PHP `pdo_sqlite` serta ekstensi yang diperlukan oleh Composer.

Buka PowerShell di direktori utama proyek, lalu jalankan:

```powershell
composer check-platform-reqs --lock
composer install
npm.cmd ci
npx.cmd playwright install chromium
```

Jika pemeriksaan Composer gagal karena ekstensi PHP belum aktif, periksa konfigurasi PHP CLI dengan `php --ini`. Koneksi internet diperlukan untuk mengunduh dependensi, Chromium, dan font dari Bunny Fonts pada build pertama yang belum memiliki cache.

## Menjalankan pengujian

```powershell
npm.cmd run test:cv
```

Untuk menjalankan salah satu jenis pengujian saja:

```powershell
npm.cmd run test:cv:unit
npm.cmd run test:cv:ui
```

Instalasi dependensi tidak perlu diulang setiap kali menjalankan tes. Pada sistem yang tidak menggunakan ekstensi `.cmd`, gunakan `npm` dan `npx`.

Database SQLite, akun uji, build frontend, dan server lokal disiapkan otomatis untuk pengujian browser. Tidak perlu membuat `.env`, menjalankan server secara manual, atau menggunakan database pengembangan. Server dan berkas sementara dibersihkan setelah pengujian selesai.

## Hasil pengujian

Lokasi laporan ditampilkan di terminal (`storage/logs/cv-testing/run-*/`).

- `unit.log` dan `unit-junit.xml`: hasil unit test.
- `browser.log` dan `browser-results.json`: hasil setiap skenario browser.
- `browser-db-audit.json`: hasil pemeriksaan database uji.
- Berkas PNG: tangkapan layar selama pengujian.
- `build.log`, `fixture.log`, dan `server.log`: log persiapan dan server.

Jika pengujian gagal, perintah menghasilkan exit code bukan nol.

Pengujian telah diverifikasi pada Windows dengan PHP 8.5.5, Node.js 24.14.0, dan Chromium bawaan Playwright. Skenario UI menggunakan tampilan desktop dan emulasi layar 320 piksel, bukan perangkat fisik.
