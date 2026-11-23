# Panel Moderator Front-end Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Blade-based `/admin` panel with a dummy session login and a dashboard UI built on the halal.in design system.

**Architecture:** Plain Laravel controllers return Blade views; a tiny middleware checks a session flag set by the dummy login. Styling uses Tailwind 4 through a separate `resources/css/admin.css` Vite entry holding the admin design tokens.

**Tech Stack:** Laravel 13, Blade, Tailwind 4 (Vite), Pest.

**Spec:** `docs/superpowers/specs/2026-11-23-admin-panel-frontend-design.md`

## Global Constraints
- No database access; no Fortify/User model use in admin code.
- Credentials: `moderator@halal.in` / `password`, from `config/admin.php` (env-overridable `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
- Session key: `admin_logged_in` (bool), `admin_name` (string, "Moderator").
- Colors: emerald `#137547`, deep `#093721`, mint `#E8F5EE`, porcelain `#F8FAFC`, amber `#D97706`. Fonts: Plus Jakarta Sans, Playfair Display.
- UI copy in Bahasa Indonesia. No `.tsx` for admin.
- Non-dashboard sidebar items link to `#`.

## Review Focus
- Already logged-in admin visiting `/admin/login` → redirected to dashboard.
- Wrong password → back to login with error and email kept (`withInput`), password not kept.
- `/admin` (bare) → redirects to dashboard (or login if guest).
- Logout via GET must not work (POST only, CSRF protected).
- Email comparison should be case-insensitive / trimmed.

---

### Task 1: Routes, config, middleware, controllers (with tests)

**Files:**
- Create: `config/admin.php`, `app/Http/Middleware/EnsureAdminSession.php`, `app/Http/Controllers/Admin/AuthController.php`, `app/Http/Controllers/Admin/DashboardController.php`, `routes/admin.php`, `tests/Feature/Admin/AdminAuthTest.php`
- Modify: `routes/web.php` (require `admin.php`), `bootstrap/app.php` (alias `admin.session`)

**Interfaces — Produces:** route names `admin.login` (GET), `admin.login.attempt` (POST), `admin.logout` (POST), `admin.dashboard` (GET), `admin.index` (GET `/admin` → redirect). Views `admin.auth.login`, `admin.dashboard` (Task 2/3). Dashboard view receives `$stats`, `$kycQueue`, `$reports` arrays.

- [ ] Tests: guest `/admin/dashboard` redirects to `admin.login`; login page OK; correct creds redirect to dashboard and set session; wrong creds redirect back with `email` error and old email; session flag → dashboard OK and shows "Dashboard"; logged-in visit to login redirects to dashboard; logout clears session; GET logout 405; uppercased email with spaces logs in.
- [ ] Run `php artisan test tests/Feature/Admin` → FAIL.
- [ ] Implement; guest logic for login lives in `AuthController::show` (redirect if flag set). Login validates `email` required|email, `password` required; regenerate session on success.
- [ ] Run tests → PASS (views from Tasks 2–3 needed; create minimal stubs first, flesh out next).
- [ ] Commit.

### Task 2: Styles + layout + sidebar + login page

**Files:**
- Create: `resources/css/admin.css`, `resources/views/layouts/admin.blade.php`, `resources/views/layouts/admin-guest.blade.php`, `resources/views/components/admin/sidebar.blade.php`, `resources/views/components/admin/icon.blade.php`, `resources/views/admin/auth/login.blade.php`
- Modify: `vite.config.ts` (add `resources/css/admin.css` input)

- [ ] Sidebar matches mockup: logo mark + "halal.in" | "Panel Moderator", items Dashboard, Manajemen Pengguna, Verifikasi KYC, Laporan Pengguna, Hak Akses & Keamanan, Pengaturan; active = mint bg + emerald text; "Keluar" red, POST form to `admin.logout`.
- [ ] Login: split screen — deep-green brand panel (Playfair headline, values) and form card (email, password, show/hide toggle, error, dummy-credential hint).
- [ ] `npm run build` succeeds; tests still pass. Commit.

### Task 3: Dashboard page

**Files:**
- Create: `resources/views/admin/dashboard.blade.php`, `resources/views/components/admin/stat-card.blade.php`, `resources/views/components/admin/badge.blade.php`
- Modify: `app/Http/Controllers/Admin/DashboardController.php` (dummy data)

- [ ] Header (greeting, date, search, notification, profile chip), 4 stat cards (Antrean KYC, Laporan Terbuka, Pengguna Aktif, Ta'aruf Berjalan), KYC queue table with Setuju/Tolak (non-functional), urgent reports list sorted by urgency (Kritis/Tinggi/Sedang), moderator capacity bar (NFR-06), recent activity log (NFR-03).
- [ ] Tests pass, build OK. Commit.
