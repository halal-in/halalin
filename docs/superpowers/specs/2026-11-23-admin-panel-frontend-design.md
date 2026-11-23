# Panel Moderator halal.in — Front-end (Login + Dashboard)

## Intent
A Blade-based moderator panel, separate from the React/Inertia user app, matching the
halal.in design system (moodboard) and the provided sidebar mockup. UI only for now.

## Goals
- `/admin` routes: login (GET/POST), logout (POST), dashboard (GET).
- Dummy login: hardcoded credentials in `config/admin.php` (`moderator@halal.in` / `password`),
  stored as a session flag; middleware guards the dashboard.
- Dashboard with dummy data: greeting header, 4 stat cards (Antrean KYC, Laporan Terbuka,
  Pengguna Aktif, Ta'aruf Berjalan), KYC queue table (Setuju/Tolak), urgent reports list.

## Non-goals
- No DB access, no Fortify integration, no real auth.
- Other sidebar items (Manajemen Pengguna, Verifikasi KYC, Laporan, Hak Akses, Pengaturan)
  render as links to `#` — no pages yet.
- No TSX for the admin panel.

## Approaches
1. **Blade + Tailwind via separate `admin.css` Vite entry (picked)** — reuses existing Tailwind 4
   pipeline, isolates admin tokens from starter-kit theme.
2. Blade + plain CSS — duplicates utilities, diverges from project tooling.
3. Inertia/React — rejected: user wants Blade.

## Design decisions
- Tokens: emerald `#137547`, deep `#093721`, mint `#E8F5EE`, porcelain `#F8FAFC`,
  amber `#D97706`; fonts Plus Jakarta Sans (UI) and Playfair Display (display), via Bunny Fonts.
- Sidebar per mockup: logo + "Panel Moderator", active item mint background with emerald text,
  "Keluar" in red at the bottom (logout form).
- Icons: inline SVG (lucide paths), no new dependencies.
- Layout: `resources/views/layouts/admin.blade.php`; components under
  `resources/views/components/admin/`.

## Left to the builder
Exact spacing, copy for dummy rows, responsive behaviour below desktop (sidebar collapses).
