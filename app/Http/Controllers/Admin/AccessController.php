<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

/** Hak Akses (RBAC) & Keamanan Rute. */
class AccessController extends Controller
{
    public function index(): Response
    {
        $roles = Role::where('name', 'moderator')->where('is_moderator', true)->withCount('users')->get();

        return Inertia::render('admin/access', [
            'securityStatus' => [
                'label' => 'Aktif & Terlindungi (Middleware Gatekeeper V2.4)',
                'encryption' => 'TLS 1.3 / AES-256-GCM',
                'fail2ban' => User::whereIn('role_id', $roles->pluck('id'))->where('is_blocked', true)->count(),
            ],
            'roles' => $roles->map(fn (Role $role) => [
                'key' => $role->name,
                'short' => 'Moderator',
                'name' => $role->label ?? $role->name,
                'tier' => $role->tier ?? '',
                'accounts' => $role->users_count,
                'tone' => 'deep',
                'description' => $role->description ?? '',
                'scope' => $role->scope ?? '-',
            ])->values()->all(),
            'permissions' => collect(config('admin.permissions'))->map(fn (array $p, string $key) => [
                'key' => $key,
                'label' => $p['label'],
                'description' => $p['description'],
                'grants' => $roles->pluck('name')->all(),
            ])->values()->all(),
            'securitySettings' => [
                ['key' => 'session', 'label' => 'Proteksi JWT Session Timeout', 'description' => 'Masa kedaluwarsa sesi token moderator', 'value' => config('admin.security.session_timeout'), 'kind' => 'value', 'editable' => false],
                ['key' => '2fa', 'label' => 'Two-Factor Authentication (2FA)', 'description' => 'TOTP Authenticator App / WhatsApp OTP', 'value' => config('admin.security.two_factor'), 'kind' => 'pill', 'editable' => false],
                ['key' => 'ip', 'label' => 'IP Whitelist Office Subnet', 'description' => 'CIDR Pembatasan akses konsol moderator', 'value' => config('admin.security.ip_whitelist'), 'kind' => 'value', 'editable' => false],
                ['key' => 'rate', 'label' => 'Rate Limiting API Gateway', 'description' => 'Pencegahan brute-force & automated scraping', 'value' => config('admin.security.rate_limit'), 'kind' => 'value', 'editable' => false],
            ],
            'auditTrail' => $this->auditTrail(),
            'streamId' => 'audit_logs',
        ]);
    }

    /** @return list<array<string, mixed>> */
    private function auditTrail(): array
    {
        $titles = [
            'kyc.approved' => 'Verifikasi KYC Disetujui', 'kyc.rejected' => 'Verifikasi KYC Ditolak',
            'kyc.reupload' => 'Permintaan Unggah Ulang', 'kyc.noted' => 'Catatan KYC',
            'user.warned' => 'Teguran Resmi', 'user.suspended' => 'Penangguhan Akun', 'user.banned' => 'Pemblokiran Akun',
            'report.resolved' => 'Eksekusi Sanksi', 'report.dismissed' => 'Laporan Dibatalkan', 'report.escalated' => 'Eskalasi Laporan',
            'role.matrix_updated' => 'Perubahan Matriks Hak Akses', 'auth.login' => 'Login Moderator', 'auth.logout' => 'Logout Moderator',
        ];

        return AuditLog::with(['actor', 'subject'])->latest('created_at')->latest('id')->limit(3)->get()
            ->map(fn (AuditLog $log) => [
                'icon' => str_starts_with($log->action, 'auth.') ? 'login' : (str_starts_with($log->action, 'role.') ? 'role' : 'kyc'),
                'title' => $titles[$log->action] ?? ucfirst(str_replace(['.', '_'], ' ', $log->action)),
                'time' => $log->created_at->isToday()
                    ? $log->created_at->format('H:i').' WIB'
                    : $log->created_at->locale('id')->translatedFormat('d M, H:i').' WIB',
                'actor' => $log->actor?->name,
                'actorId' => $log->actor ? 'MOD-'.str_pad((string) $log->actor->id, 2, '0', STR_PAD_LEFT) : null,
                'text' => $log->description,
                'target' => $log->subject instanceof User ? $log->subject->name : null,
                'tone' => str_contains($log->action, 'banned') || str_contains($log->action, 'resolved') ? 'red' : 'plain',
            ])->all();
    }
}
