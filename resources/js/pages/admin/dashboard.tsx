import { Head, Link } from '@inertiajs/react';
import {
    ChevronRight,
    CircleCheck,
    Flag,
    Heart,
    IdCard,
    TrendingUp,
    TriangleAlert,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { AdminBadge } from '@/components/admin/admin-badge';
import {
    AvatarPlaceholder,
    Card,
    EmptyState,
} from '@/components/admin/admin-ui';
import { GrowthChart } from '@/components/admin/growth-chart';
import { demoAction } from '@/lib/admin-demo';
import { cn } from '@/lib/utils';
import { kyc, reports } from '@/routes/admin';
import type { DashboardProps, DashboardStat, TaarufStage } from '@/types';

const statIcons = { users: Users, 'id-card': IdCard, flag: Flag, heart: Heart };

const statIconTones: Record<DashboardStat['tone'], string> = {
    deep: 'bg-brand-deep text-white',
    amber: 'bg-honor text-white',
    red: 'bg-red-700 text-white',
    green: 'bg-brand text-white',
};

const pillTones: Record<DashboardStat['pillTone'], string> = {
    up: 'bg-mint text-brand-deep ring-1 ring-brand/15',
    warning: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    danger: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

const stageColors: Record<TaarufStage['color'], string> = {
    blue: 'bg-blue-500',
    green: 'bg-brand',
    amber: 'bg-honor',
    deep: 'bg-brand-deep',
};

const activityTags = {
    green: 'mint',
    amber: 'amber',
    red: 'red',
} as const;

const IKHWAN_COLOR = '#1f4d3a';
const AKHWAT_COLOR = '#c9775f';

function FooterLink({
    children,
    onClick,
    href,
}: {
    children: string;
    onClick?: () => void;
    href?: string;
}) {
    const className =
        'inline-flex cursor-pointer items-center gap-1 text-sm font-semibold text-brand hover:text-brand-deep';

    return href ? (
        <Link href={href} className={className}>
            {children} <ChevronRight className="size-4" />
        </Link>
    ) : (
        <button type="button" onClick={onClick} className={className}>
            {children} <ChevronRight className="size-4" />
        </button>
    );
}

export default function AdminDashboard({
    stats,
    growth,
    taarufStages,
    taarufSummary,
    activities,
    kycRequests,
    reportRequests,
    kycReviewHours,
}: DashboardProps) {
    const [rangeKey, setRangeKey] = useState(growth.ranges[1]?.key ?? '');
    const range =
        growth.ranges.find((r) => r.key === rangeKey) ?? growth.ranges[0];
    const totalNew = range.totals.ikhwan + range.totals.akhwat;
    const pct = (n: number) => Math.round((n / Math.max(totalNew, 1)) * 100);

    const totalPairs = taarufStages.reduce((sum, s) => sum + s.pairs, 0);

    const [queueTab, setQueueTab] = useState<'kyc' | 'reports'>('kyc');

    return (
        <>
            <Head title="Dashboard Moderator" />

            {/* Stat cards */}
            <section className="grid grid-cols-4 gap-5" aria-label="Ringkasan">
                {stats.map((stat) => {
                    const Icon = statIcons[stat.icon];

                    return (
                        <Card
                            key={stat.label}
                            className="flex items-center gap-4 px-5 py-5"
                        >
                            <span
                                className={cn(
                                    'grid size-12 shrink-0 place-items-center rounded-xl',
                                    statIconTones[stat.tone],
                                )}
                            >
                                <Icon className="size-6" strokeWidth={2} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">
                                    {stat.label}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <span className="text-3xl font-bold text-slate-900">
                                        {stat.value}
                                    </span>
                                    <span
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                                            pillTones[stat.pillTone],
                                        )}
                                    >
                                        {stat.pillTone === 'up' &&
                                            stat.pill.startsWith('+') &&
                                            stat.pill.endsWith('%') && (
                                                <TrendingUp className="size-3" />
                                            )}
                                        {stat.pill}
                                    </span>
                                </div>
                            </div>
                        </Card>
                    );
                })}
            </section>

            <div className="mt-6 grid grid-cols-2 gap-6">
                {/* Growth chart */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-display text-xl font-semibold text-brand-deep">
                                Grafik Pertumbuhan Pengguna
                            </h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Pendaftaran Ikhwan (Pria) & Akhwat (Wanita)
                            </p>
                        </div>
                        <div
                            role="tablist"
                            aria-label="Rentang waktu"
                            className="flex shrink-0 rounded-lg border border-slate-200 bg-porcelain p-1"
                        >
                            {growth.ranges.map((r) => (
                                <button
                                    key={r.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={r.key === range.key}
                                    onClick={() => setRangeKey(r.key)}
                                    className={cn(
                                        'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium',
                                        r.key === range.key
                                            ? 'bg-white text-brand-deep shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800',
                                    )}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                        <span className="flex items-center gap-2">
                            <span
                                className="size-3 rounded-full"
                                style={{ backgroundColor: IKHWAN_COLOR }}
                            />
                            Ikhwan: <strong>{range.totals.ikhwan}</strong> (
                            {pct(range.totals.ikhwan)}%)
                        </span>
                        <span className="flex items-center gap-2">
                            <span
                                className="size-3 rounded-full"
                                style={{ backgroundColor: AKHWAT_COLOR }}
                            />
                            Akhwat: <strong>{range.totals.akhwat}</strong> (
                            {pct(range.totals.akhwat)}%)
                        </span>
                        <span className="flex items-center gap-1.5 font-medium text-brand">
                            <CircleCheck className="size-4" />
                            {growth.verifiedPhone}% Terverifikasi No. HP
                        </span>
                    </div>

                    <div className="mt-6 flex-1">
                        <GrowthChart
                            labels={range.labels}
                            series={[
                                {
                                    label: 'Ikhwan',
                                    values: range.ikhwan,
                                    color: IKHWAN_COLOR,
                                },
                                {
                                    label: 'Akhwat',
                                    values: range.akhwat,
                                    color: AKHWAT_COLOR,
                                },
                            ]}
                        />
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-500">
                            Rata-rata {range.average.toLocaleString('id-ID')}{' '}
                            pendaftar per hari
                        </p>
                        <FooterLink
                            onClick={() =>
                                demoAction('Halaman analitik belum tersedia')
                            }
                        >
                            Lihat Detail Analitik
                        </FooterLink>
                    </div>
                </Card>

                {/* Ta'aruf stages */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-display text-xl font-semibold text-brand-deep">
                                Chart Aktivitas Ta'aruf
                            </h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Status dan tahapan {totalPairs} pasangan saat
                                ini
                            </p>
                        </div>
                        <AdminBadge tone="mint" className="rounded-md">
                            Syar'i Guided
                        </AdminBadge>
                    </div>

                    <ul className="mt-6 space-y-5">
                        {taarufStages.map((stage) => {
                            const share = Math.round(
                                (stage.pairs / Math.max(totalPairs, 1)) * 100,
                            );

                            return (
                                <li key={stage.label}>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-2 text-slate-700">
                                            <span
                                                className={cn(
                                                    'size-2.5 rounded-full',
                                                    stageColors[stage.color],
                                                )}
                                            />
                                            {stage.label}
                                        </span>
                                        <span className="text-slate-500">
                                            <strong className="text-slate-800">
                                                {stage.pairs}
                                            </strong>{' '}
                                            pasang ({share}%)
                                        </span>
                                    </div>
                                    <div
                                        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                                        role="progressbar"
                                        aria-label={stage.label}
                                        aria-valuenow={share}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                    >
                                        <div
                                            className={cn(
                                                'h-full rounded-full',
                                                stageColors[stage.color],
                                            )}
                                            style={{ width: `${share}%` }}
                                        />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>

                    {taarufSummary.akadThisMonth > 0 && (
                        <div className="mt-6 flex items-center gap-3 rounded-xl border border-brand/15 bg-mint/70 px-4 py-3 text-sm text-brand">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-deep text-white">
                                <Heart className="size-4" />
                            </span>
                            <p>
                                Alhamdulillah,{' '}
                                <strong>
                                    {taarufSummary.akadThisMonth} pasangan
                                </strong>{' '}
                                telah resmi melangsungkan Akad Nikah pada bulan
                                ini.
                            </p>
                        </div>
                    )}

                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-500">
                            Rerata durasi proses: {taarufSummary.averageDays}{' '}
                            Hari
                        </p>
                        <FooterLink
                            onClick={() =>
                                demoAction('Jadwal Nadhor belum tersedia')
                            }
                        >
                            Buka Jadwal Nadhor
                        </FooterLink>
                    </div>
                </Card>

                {/* Recent activity */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-display text-xl font-semibold text-brand-deep">
                                Aktivitas Terbaru
                            </h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Log interaksi sistem & pendampingan moderator
                            </p>
                        </div>
                        <span className="flex items-center gap-1.5 text-sm font-medium text-brand">
                            <span className="size-2 rounded-full bg-brand" />
                            Live Update
                        </span>
                    </div>

                    {activities.length === 0 ? (
                        <EmptyState
                            title="Belum ada aktivitas"
                            description="Interaksi pengguna dan tindakan moderator akan tercatat di sini."
                        />
                    ) : (
                        <ol className="mt-5 mb-6 space-y-5">
                            {activities.map((activity) => (
                                <li
                                    key={`${activity.actor}-${activity.time}`}
                                    className="flex gap-3"
                                >
                                    {activity.initials ? (
                                        <AvatarPlaceholder
                                            initials={activity.initials}
                                            tone={
                                                activity.tone === 'amber'
                                                    ? 'sand'
                                                    : 'mint'
                                            }
                                        />
                                    ) : (
                                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
                                            <TriangleAlert className="size-5" />
                                        </span>
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-sm text-slate-700">
                                            <span className="font-semibold text-brand-deep">
                                                {activity.actor}
                                            </span>{' '}
                                            {activity.text}
                                        </p>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <span className="text-xs text-slate-400">
                                                {activity.time}
                                            </span>
                                            <AdminBadge
                                                tone={
                                                    activityTags[activity.tone]
                                                }
                                                className="rounded-md px-2 text-[11px]"
                                            >
                                                {activity.tag}
                                            </AdminBadge>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}

                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-500">
                            Tersimpan di audit log server
                        </p>
                        <FooterLink
                            onClick={() =>
                                demoAction('Riwayat lengkap belum tersedia')
                            }
                        >
                            Lihat Riwayat Lengkap
                        </FooterLink>
                    </div>
                </Card>

                {/* Pending KYC & reports */}
                <Card className="flex flex-col p-6">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-display text-xl font-semibold text-brand-deep">
                                Pengajuan KYC & Laporan Terbaru
                            </h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Tindakan cepat untuk moderator bertugas
                            </p>
                        </div>
                        <div
                            role="tablist"
                            aria-label="Jenis antrean"
                            className="flex shrink-0 rounded-lg border border-slate-200 bg-porcelain p-1"
                        >
                            {(
                                [
                                    [
                                        'kyc',
                                        `Antrean KYC (${kycRequests.length})`,
                                    ],
                                    [
                                        'reports',
                                        `Laporan (${reportRequests.length})`,
                                    ],
                                ] as const
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="tab"
                                    aria-selected={queueTab === key}
                                    onClick={() => setQueueTab(key)}
                                    className={cn(
                                        'cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium',
                                        queueTab === key
                                            ? 'bg-white text-brand-deep shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800',
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="mt-5 space-y-3">
                        {queueTab === 'kyc' &&
                            (kycRequests.length === 0 ? (
                                <EmptyState
                                    title="Antrean KYC kosong"
                                    description="Semua pengajuan di daftar cepat sudah diputuskan."
                                />
                            ) : (
                                kycRequests.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3"
                                    >
                                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-mint text-xs font-bold text-brand-deep">
                                            KTP
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold text-slate-800">
                                                {item.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {item.detail}
                                            </p>
                                        </div>
                                        {/* Decisions happen on the KYC page, after the 4-point checklist. */}
                                        <Link
                                            href={kyc().url}
                                            className="rounded-lg bg-brand-deep px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white hover:bg-brand"
                                        >
                                            Tinjau Berkas
                                        </Link>
                                    </div>
                                ))
                            ))}

                        {(queueTab === 'reports' || kycRequests.length > 0) &&
                            reportRequests.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/60 px-4 py-3"
                                >
                                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-100 text-red-700">
                                        <Flag className="size-4" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="flex items-center gap-2 font-semibold text-slate-800">
                                            {item.title}
                                            {item.priority && (
                                                <AdminBadge
                                                    tone="red"
                                                    className="rounded-md px-2 text-[11px]"
                                                >
                                                    Prioritas
                                                </AdminBadge>
                                            )}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">
                                            {item.detail}
                                        </p>
                                    </div>
                                    <Link
                                        href={reports().url}
                                        className="rounded-lg bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800"
                                    >
                                        Investigasi
                                    </Link>
                                </div>
                            ))}
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <p className="text-sm text-slate-500">
                            Standar review KYC: maks. {kycReviewHours} Jam
                        </p>
                        <FooterLink
                            href={
                                queueTab === 'kyc' ? kyc().url : reports().url
                            }
                        >
                            Buka Semua Antrean
                        </FooterLink>
                    </div>
                </Card>
            </div>
        </>
    );
}
