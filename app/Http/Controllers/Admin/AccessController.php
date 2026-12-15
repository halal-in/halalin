<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\FlashesToast;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Hak Akses (RBAC) & Keamanan Rute. */
class AccessController extends Controller
{
    use FlashesToast;

    /** Card order and colour of the known moderator roles. */
    private const ROLE_ORDER = ['super_admin' => 'deep', 'ustaz' => 'green', 'reviewer_kyc' => 'amber', 'tim_aduan' => 'red'];

    private const SHORT_NAMES = ['super_admin' => 'Super Admin', 'ustaz' => 'Ustaz Pendamping', 'reviewer_kyc' => 'Reviewer KYC', 'tim_aduan' => 'Tim Aduan'];

    public function index(): Response
    {
        $roles = $this->moderatorRoles();

        return Inertia::render('admin/access', [
            'securityStatus' => [
                'label' => 'Aktif & Terlindungi (Middleware Gatekeeper V2.4)',
                'encryption' => 'TLS 1.3 / AES-256-GCM',
                'fail2ban' => User::whereIn('role_id', $roles->pluck('id'))->where('is_blocked', true)->count(),
            ],
            'roles' => $roles->map(fn (Role $role) => [
                'key' => $role->name,
                'short' => self::SHORT_NAMES[$role->name] ?? ($role->label ?? $role->name),
                'name' => $role->label ?? $role->name,
                'tier' => $role->tier ?? '',
                'accounts' => $role->users_count,
                'tone' => self::ROLE_ORDER[$role->name] ?? 'green',
                'description' => $role->description ?? '',
                'scope' => $role->scope ?? '-',
            ])->values()->all(),
            'permissions' => collect(config('admin.permissions'))->map(fn (array $p, string $key) => [
                'key' => $key,
                'label' => $p['label'],
                'description' => $p['description'],
                'grants' => $roles->filter(fn (Role $r) => $r->name === 'super_admin' || $r->permissions->contains('permission', $key))
                    ->pluck('name')->values()->all(),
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

    public function updateMatrix(Request $request): RedirectResponse
    {
        $roles = $this->moderatorRoles()->keyBy('name');
        $catalog = array_keys(config('admin.permissions'));

        $data = $request->validate([
            'grants' => ['present', 'array'],
            'grants.*' => ['array'],
            'grants.*.*' => ['string', Rule::in($catalog)],
        ], ['grants.*.*.in' => 'Izin tidak dikenal.']);

        $unknown = array_diff(array_keys($data['grants']), $roles->keys()->all());
        if ($unknown !== []) {
            throw ValidationException::withMessages(['grants' => 'Peran bukan peran moderator: '.implode(', ', $unknown).'.']);
        }

        $actor = $request->user();
        $ownRole = $actor->role->name;
        if ($ownRole !== 'super_admin' && isset($data['grants'][$ownRole]) && ! in_array('rbac', $data['grants'][$ownRole], true)) {
            throw ValidationException::withMessages(['grants' => 'Anda tidak dapat mencabut izin Hak Akses dari peran Anda sendiri.']);
        }

        $changes = [];
        DB::transaction(function () use ($data, $roles, &$changes) {
            foreach ($data['grants'] as $name => $permissions) {
                if ($name === 'super_admin') {
                    continue; // always holds every permission
                }

                $role = $roles[$name];
                $before = $role->permissions->pluck('permission')->sort()->values()->all();
                $after = collect($permissions)->unique()->sort()->values()->all();

                if ($before === $after) {
                    continue;
                }

                $role->permissions()->delete();
                foreach ($after as $permission) {
                    $role->permissions()->create(['permission' => $permission]);
                }
                $changes[$name] = ['before' => $before, 'after' => $after];
            }
        });

        AuditLog::record($actor, 'role.matrix_updated', 'memperbarui matriks hak akses', null, ['changes' => $changes]);

        return $this->toastBack($changes === [] ? 'Tidak ada perubahan pada matriks.' : 'Matriks hak akses disimpan.');
    }

    /** @return Collection<int, Role> */
    private function moderatorRoles()
    {
        $order = array_keys(self::ROLE_ORDER);

        return Role::where('is_moderator', true)->with('permissions')->withCount('users')->get()
            ->sortBy(fn (Role $r) => array_search($r->name, $order, true) === false ? 99 : array_search($r->name, $order, true))
            ->values();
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
