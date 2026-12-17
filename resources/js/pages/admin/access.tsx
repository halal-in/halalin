import { Head } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronRight,
    CircleCheck,
    Download,
    Gauge,
    KeyRound,
    MapPinCheck,
    Minus,
    Network,
    RefreshCw,
    Router,
    ScrollText,
    ShieldCheck,
    Table2,
    Timer,
    UserCog,
    UserRoundPlus,
    UsersRound,
} from 'lucide-react';
import { AdminBadge } from '@/components/admin/admin-badge';
import { AdminButton, Card, PageHeader } from '@/components/admin/admin-ui';
import { demoAction } from '@/lib/admin-demo';
import { cn } from '@/lib/utils';
import type { AccessProps, AccessRole } from '@/types';

const roleTones: Record<
    AccessRole['tone'],
    { bar: string; icon: string; tier: string; pill: string; head: string }
> = {
    deep: {
        bar: 'bg-brand-deep',
        icon: 'bg-mint text-brand-deep',
        tier: 'text-slate-800',
        pill: 'bg-mint text-brand-deep',
        head: 'text-brand-deep',
    },
    green: {
        bar: 'bg-brand',
        icon: 'bg-mint text-brand',
        tier: 'text-brand',
        pill: 'bg-mint text-brand-deep',
        head: 'text-brand',
    },
    amber: {
        bar: 'bg-amber-700',
        icon: 'bg-amber-50 text-amber-800',
        tier: 'text-amber-800',
        pill: 'bg-amber-50 text-amber-800',
        head: 'text-amber-800',
    },
    red: {
        bar: 'bg-red-600',
        icon: 'bg-red-50 text-red-600',
        tier: 'text-red-700',
        pill: 'bg-red-50 text-red-700',
        head: 'text-red-700',
    },
};

const settingIcons: Record<string, typeof Timer> = {
    session: Timer,
    '2fa': KeyRound,
    ip: Network,
    rate: Gauge,
};

const auditIcons = { kyc: UserCog, role: UsersRound, login: MapPinCheck };

export default function AdminAccess({
    securityStatus,
    roles,
    permissions,
    securitySettings,
    auditTrail,
    streamId,
}: AccessProps) {
    return (
        <>
            <Head title="Hak Akses & Keamanan" />

            <PageHeader
                eyebrow="Modul Tata Kelola Otoritas"
                title="Hak Akses (RBAC) & Keamanan Rute"
                description="Lihat izin moderator, pengaturan keamanan dan riwayat audit."
                actions={
                    <>
                        <AdminButton
                            variant="secondary"
                            icon={Download}
                            onClick={() =>
                                demoAction('Ekspor audit log belum tersedia')
                            }
                        >
                            Audit Log Ekspor
                        </AdminButton>
                        <AdminButton
                            variant="secondary"
                            icon={UserRoundPlus}
                            onClick={() =>
                                demoAction('Undangan moderator belum tersedia')
                            }
                        >
                            Undang Moderator
                        </AdminButton>
                    </>
                }
            />

            {/* Security status */}
            <section className="mt-5 flex items-center gap-4 rounded-2xl border border-brand/20 bg-mint/50 px-6 py-4">
                <span className="grid size-10 place-items-center rounded-lg bg-brand-deep text-white">
                    <ShieldCheck className="size-5" />
                </span>
                <div className="flex-1">
                    <p className="text-xs font-semibold tracking-[0.08em] text-slate-700 uppercase">
                        Status Keamanan Sistem
                    </p>
                    <p className="font-display text-lg font-semibold text-brand-deep">
                        {securityStatus.label}
                    </p>
                </div>
                <p className="flex items-center gap-2 text-sm text-slate-600">
                    Enkripsi Rute:
                    <code className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-800">
                        {securityStatus.encryption}
                    </code>
                </p>
                <p className="flex items-center gap-2 text-sm text-slate-600">
                    Fail2Ban:
                    <span className="rounded-full border border-brand/20 bg-mint px-2.5 py-1 font-mono text-xs font-semibold text-brand-deep">
                        {securityStatus.fail2ban} Blokir Aktif
                    </span>
                </p>
            </section>

            {/* Roles */}
            <div className="mt-6 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-brand-deep">
                    <UserCog className="size-5" />
                    Peran Moderator Aktif & Pembagian Tugas
                </h2>
                <p className="text-sm text-slate-600">
                    {roles.length} Peran Terdaftar
                </p>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-4">
                {roles.map((role) => {
                    const tone = roleTones[role.tone];
                    const Icon = ShieldCheck;

                    return (
                        <Card
                            key={role.key}
                            className="relative flex flex-col overflow-hidden p-5"
                        >
                            <span
                                className={cn(
                                    'absolute inset-x-0 top-0 h-1',
                                    tone.bar,
                                )}
                            />
                            <div className="flex items-center justify-between">
                                <span
                                    className={cn(
                                        'grid size-9 place-items-center rounded-lg',
                                        tone.icon,
                                    )}
                                >
                                    <Icon className="size-4" />
                                </span>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-1 font-mono text-xs font-semibold',
                                        tone.pill,
                                    )}
                                >
                                    {role.accounts} Akun Aktif
                                </span>
                            </div>
                            <h3 className="mt-4 font-display text-lg leading-snug font-semibold text-slate-900">
                                {role.name}
                            </h3>
                            <p
                                className={cn(
                                    'mt-1 text-xs font-semibold tracking-wide',
                                    tone.tier,
                                )}
                            >
                                {role.tier}
                            </p>
                            <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">
                                {role.description}
                            </p>
                            <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                <p className="text-xs text-slate-600">
                                    Cakupan Modul: {role.scope}
                                </p>
                                <button
                                    type="button"
                                    onClick={() =>
                                        demoAction(
                                            `Detail role ${role.name} belum tersedia`,
                                        )
                                    }
                                    className="inline-flex shrink-0 cursor-pointer items-center text-sm font-medium text-slate-800 hover:text-brand-deep"
                                >
                                    Detail <ChevronRight className="size-4" />
                                </button>
                            </div>
                        </Card>
                    );
                })}
            </div>

            {/* Permission matrix */}
            <Card className="mt-6 overflow-hidden">
                <div className="flex items-start justify-between gap-6 px-6 py-5">
                    <div>
                        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-brand-deep">
                            <Table2 className="size-5" />
                            Matriks Hak Akses & Otoritas Fitur
                        </h2>
                        <p className="mt-1 max-w-md text-sm text-slate-600">
                            Semua moderator memiliki izin panel yang sama.
                        </p>
                    </div>
                </div>

                <table className="w-full text-left">
                    <thead className="border-y border-slate-200 bg-porcelain text-xs font-semibold tracking-[0.06em] text-slate-700 uppercase">
                        <tr>
                            <th scope="col" className="w-[44%] px-6 py-4">
                                Fitur & Modul Sensitif Platform
                            </th>
                            {roles.map((role) => (
                                <th
                                    key={role.key}
                                    scope="col"
                                    className={cn(
                                        'px-3 py-4 text-center font-display text-sm tracking-normal normal-case',
                                        roleTones[role.tone].head,
                                    )}
                                >
                                    {role.short}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {permissions.map((permission) => (
                            <tr key={permission.key}>
                                <th
                                    scope="row"
                                    className="px-6 py-4 font-normal"
                                >
                                    <p className="font-medium text-slate-900">
                                        {permission.label}
                                    </p>
                                    <p className="text-sm text-slate-600">
                                        {permission.description}
                                    </p>
                                </th>
                                {roles.map((role) => {
                                    const granted = permission.grants.includes(role.key);
                                    const label = `${permission.label} — ${role.name}`;

                                    return (
                                        <td
                                            key={role.key}
                                            className="px-3 py-4 text-center"
                                        >
                                            <span
                                                role="img"
                                                aria-label={`${label}: ${granted ? 'diizinkan' : 'tidak diizinkan'}`}
                                                className="inline-grid place-items-center"
                                            >
                                                {granted ? (
                                                    <CircleCheck className="size-5 text-brand-deep" />
                                                ) : (
                                                    <Minus className="size-4 text-slate-300" />
                                                )}
                                            </span>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            <div className="mt-6 grid grid-cols-2 gap-6">
                {/* API security */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <span className="grid size-10 place-items-center rounded-lg bg-mint text-brand-deep">
                                <Router className="size-5" />
                            </span>
                            <div>
                                <h2 className="font-display text-xl font-semibold text-brand-deep">
                                    Konfigurasi Keamanan Rute API
                                </h2>
                                <p className="text-sm text-slate-600">
                                    Gatekeeper Engine V2.4 Parameter
                                </p>
                            </div>
                        </div>
                        <AdminBadge tone="mint" className="px-3 py-1">
                            Optimal
                        </AdminBadge>
                    </div>

                    <ul className="mt-5 space-y-3">
                        {securitySettings.map((setting) => {
                            const Icon = settingIcons[setting.key] ?? Timer;

                            return (
                                <li
                                    key={setting.key}
                                    className="flex items-center gap-4 rounded-xl border border-slate-200 bg-porcelain px-4 py-3.5"
                                >
                                    <Icon className="size-5 shrink-0 text-slate-700" />
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium text-slate-900">
                                            {setting.label}
                                        </p>
                                        <p className="text-sm text-slate-600">
                                            {setting.description}
                                        </p>
                                    </div>
                                    {setting.kind === 'pill' ? (
                                        <AdminBadge
                                            tone="mint"
                                            className="px-3 py-1"
                                        >
                                            {setting.value}
                                        </AdminBadge>
                                    ) : (
                                        <code className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs whitespace-nowrap text-slate-800">
                                            {setting.value}
                                        </code>
                                    )}
                                    {setting.key === 'ip' && (
                                        <span
                                            className="size-2 rounded-full bg-brand-deep"
                                            aria-label="Aktif"
                                        />
                                    )}
                                </li>
                            );
                        })}
                    </ul>

                    <div className="mt-auto flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-600">
                            Divalidasi oleh Core Firewall Engine
                        </p>
                        <AdminButton
                            variant="primary"
                            onClick={() =>
                                demoAction(
                                    'Parameter middleware belum dapat diubah',
                                )
                            }
                        >
                            Sesuaikan Parameter Middleware
                        </AdminButton>
                    </div>
                </Card>

                {/* Audit trail */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <span className="grid size-10 place-items-center rounded-lg bg-slate-100 text-slate-700">
                                <ScrollText className="size-5" />
                            </span>
                            <div>
                                <h2 className="font-display text-xl font-semibold text-brand-deep">
                                    Audit Trail Aktivitas Admin Terkini
                                </h2>
                                <p className="text-sm text-slate-600">
                                    Rekaman Forensik Keamanan Terverifikasi
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                demoAction('Halaman log lengkap belum tersedia')
                            }
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-sm font-medium text-slate-800 hover:text-brand-deep"
                        >
                            Lihat Semua Log <ArrowRight className="size-4" />
                        </button>
                    </div>

                    <ol className="mt-5 space-y-3">
                        {auditTrail.map((entry) => {
                            const Icon = auditIcons[entry.icon];

                            return (
                                <li
                                    key={entry.title + entry.time}
                                    className="flex gap-4 rounded-xl border border-slate-200 bg-porcelain px-4 py-4"
                                >
                                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-slate-600 shadow-xs">
                                        <Icon className="size-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="font-semibold text-slate-900">
                                                {entry.title}
                                            </p>
                                            <time className="shrink-0 font-mono text-xs text-slate-500">
                                                {entry.time}
                                            </time>
                                        </div>
                                        <p className="mt-1 text-sm text-slate-700">
                                            {entry.actor && (
                                                <strong className="font-semibold text-brand-deep">
                                                    {entry.actor}
                                                </strong>
                                            )}
                                            {entry.actorId &&
                                                ` (#${entry.actorId})`}{' '}
                                            {entry.text}{' '}
                                            {entry.target && (
                                                <strong
                                                    className={cn(
                                                        entry.tone === 'red'
                                                            ? 'font-medium text-red-700'
                                                            : 'font-semibold text-slate-900',
                                                    )}
                                                >
                                                    {entry.tone === 'red'
                                                        ? entry.target
                                                        : entry.target}
                                                </strong>
                                            )}
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>

                    <div className="mt-auto flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                        <p className="flex items-center gap-2 text-sm text-slate-600">
                            <span className="size-2 rounded-full bg-brand-deep" />
                            Tersimpan di tabel {streamId}
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                demoAction(
                                    'Log sudah terbaru',
                                    'Tidak ada aktivitas baru sejak halaman dibuka.',
                                )
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-800 hover:text-brand-deep"
                        >
                            <RefreshCw className="size-4" /> Refresh Log
                        </button>
                    </div>
                </Card>
            </div>
        </>
    );
}
