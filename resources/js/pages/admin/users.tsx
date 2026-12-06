import { Head, Link } from '@inertiajs/react';
import {
    Ban,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    CircleX,
    Download,
    EllipsisVertical,
    Gavel,
    Heart,
    Hourglass,
    MessagesSquare,
    PersonStanding,
    Phone,
    Search,
    SlidersHorizontal,
    TriangleAlert,
    UserPlus,
    UsersRound,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminBadge } from '@/components/admin/admin-badge';
import {
    AdminButton,
    AvatarPlaceholder,
    Card,
    EmptyState,
    PageHeader,
} from '@/components/admin/admin-ui';
import { UserSummarySheet } from '@/components/admin/user-summary-sheet';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { demoAction, demoSaved } from '@/lib/admin-demo';
import { cn } from '@/lib/utils';
import { kyc } from '@/routes/admin';
import type { ManagedUser, UsersProps, UserStat } from '@/types';

const statIcons = {
    users: UsersRound,
    male: PersonStanding,
    female: PersonStanding,
    check: CircleCheck,
    chat: MessagesSquare,
    gavel: Gavel,
};

const statTones: Record<UserStat['tone'], { icon: string; pill: string }> = {
    plain: { icon: 'text-brand-deep', pill: 'text-brand-deep' },
    green: { icon: 'text-brand', pill: 'bg-mint text-brand-deep' },
    amber: { icon: 'text-honor', pill: 'bg-sand text-sand-ink' },
    red: { icon: 'text-red-600', pill: 'bg-red-50 text-red-700' },
};

const accountStyles: Record<
    ManagedUser['account']['status'],
    { tone: 'mint' | 'amber' | 'red' | 'neutral'; icon?: typeof Ban }
> = {
    active: { tone: 'mint' },
    review: { tone: 'amber' },
    warning: { tone: 'red', icon: TriangleAlert },
    reupload: { tone: 'neutral' },
    suspended: { tone: 'red', icon: Ban },
};

const kycStyles = {
    verified: { tone: 'mint' as const, icon: CircleCheck },
    pending: { tone: 'amber' as const, icon: Hourglass },
    rejected: { tone: 'red' as const, icon: CircleX },
};

const waliVerified = ['connected', 'confirmed', 'verified', 'valid'];

const statusOptions = [
    ['all', 'Semua Status Akun'],
    ['active', 'Aktif Penuh'],
    ['review', 'Menunggu Review'],
    ['warning', 'Peringatan'],
    ['reupload', 'Upload Ulang'],
    ['suspended', 'Ditangguhkan'],
] as const;

const genderOptions = [
    ['all', 'Semua Kategori (Gender)'],
    ['ikhwan', 'Ikhwan'],
    ['akhwat', 'Akhwat'],
] as const;

const waliOptions = [
    ['all', 'Verifikasi Wali'],
    ['verified', 'Wali Terverifikasi'],
    ['unverified', 'Wali Belum Terverifikasi'],
] as const;

function Select<T extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: T;
    options: readonly (readonly [T, string])[];
    onChange: (value: T) => void;
}) {
    return (
        <label className="relative">
            <span className="sr-only">{label}</span>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value as T)}
                className="h-11 cursor-pointer appearance-none rounded-lg border border-slate-200 bg-porcelain pr-10 pl-3.5 text-[0.95rem] text-slate-800 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
            >
                {options.map(([key, text]) => (
                    <option key={key} value={key}>
                        {text}
                    </option>
                ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-500" />
        </label>
    );
}

/** Builds a CSV of the rows currently on screen and downloads it. */
function exportCsv(rows: ManagedUser[]) {
    const header = [
        'ID',
        'Nama',
        'Gender',
        'Usia',
        'Domisili',
        'KYC',
        'Wali',
        'Status Akun',
        "Status Ta'aruf",
        'Registrasi',
    ];
    const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = rows.map((u) =>
        [
            u.id,
            u.name,
            u.gender,
            u.age,
            u.city,
            u.kyc.label,
            u.wali.label,
            u.account.label,
            u.taaruf.title,
            u.registered,
        ]
            .map(escape)
            .join(','),
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], {
        type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zawjan-pengguna.csv';
    a.click();
    URL.revokeObjectURL(url);
}

export default function AdminUsers({
    stats,
    totalUsers,
    users: initialUsers,
}: UsersProps) {
    const [users, setUsers] = useState(initialUsers);
    const [query, setQuery] = useState('');
    const [status, setStatus] =
        useState<(typeof statusOptions)[number][0]>('all');
    const [gender, setGender] =
        useState<(typeof genderOptions)[number][0]>('all');
    const [wali, setWali] = useState<(typeof waliOptions)[number][0]>('all');
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const filtering =
        query.trim() !== '' ||
        status !== 'all' ||
        gender !== 'all' ||
        wali !== 'all';

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();

        return users.filter(
            (u) =>
                (q === '' ||
                    [u.name, u.id, u.city].some((v) =>
                        v.toLowerCase().includes(q),
                    )) &&
                (status === 'all' || u.account.status === status) &&
                (gender === 'all' || u.gender === gender) &&
                (wali === 'all' ||
                    (wali === 'verified') ===
                        waliVerified.includes(u.wali.status)),
        );
    }, [users, query, status, gender, wali]);

    const selected = users.find((u) => u.id === selectedId) ?? null;

    const resetFilters = () => {
        setQuery('');
        setStatus('all');
        setGender('all');
        setWali('all');
    };

    const suspend = (user: ManagedUser, reason: string) => {
        setUsers((list) =>
            list.map((u) =>
                u.id === user.id
                    ? {
                          ...u,
                          account: {
                              status: 'suspended',
                              label: 'Suspend (7 Hari)',
                          },
                          note: `Suspend 7 hari: ${reason}`,
                      }
                    : u,
            ),
        );
        demoSaved(`Akun ${user.name} ditangguhkan 7 hari`);
    };

    return (
        <>
            <Head title="Manajemen Pengguna" />

            {/* Stats */}
            <section className="grid grid-cols-6 gap-3" aria-label="Ringkasan">
                {stats.map((stat) => {
                    const Icon = statIcons[stat.icon];

                    return (
                        <Card key={stat.label} className="px-4 py-3.5">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold tracking-[0.06em] text-slate-600 uppercase">
                                    {stat.label}
                                </p>
                                <Icon
                                    className={cn(
                                        'size-4',
                                        statTones[stat.tone].icon,
                                        stat.icon === 'female' && 'text-honor',
                                    )}
                                />
                            </div>
                            <div className="mt-2 flex items-end justify-between gap-2">
                                <span className="font-display text-2xl font-semibold text-brand-deep">
                                    {stat.value}
                                </span>
                                <span
                                    className={cn(
                                        'rounded-full px-2 py-0.5 text-xs whitespace-nowrap',
                                        statTones[stat.tone].pill,
                                    )}
                                >
                                    {stat.note}
                                </span>
                            </div>
                        </Card>
                    );
                })}
            </section>

            <div className="mt-5">
                <PageHeader
                    title="Manajemen Pengguna"
                    badge="Master Data"
                    description="Direktori master seluruh akun terdaftar, audit kepatuhan syar'i, pantauan ruang ta'aruf berpasangan, dan kontrol administratif."
                    actions={
                        <>
                            <AdminButton
                                variant="secondary"
                                icon={Download}
                                disabled={visible.length === 0}
                                onClick={() => {
                                    exportCsv(visible);
                                    demoSaved(
                                        `${visible.length} baris diekspor ke CSV`,
                                    );
                                }}
                            >
                                Export Data CSV
                            </AdminButton>
                            <AdminButton
                                variant="primary"
                                icon={UserPlus}
                                onClick={() =>
                                    demoAction(
                                        'Form tambah pengguna belum tersedia',
                                    )
                                }
                            >
                                Tambah Pengguna Manual
                            </AdminButton>
                        </>
                    }
                />
            </div>

            {/* Filters */}
            <Card className="mt-5 flex flex-wrap items-center gap-3 p-3">
                <label className="relative min-w-56 flex-1">
                    <span className="sr-only">Cari pengguna</span>
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Cari nama, ID, atau kota…"
                        className="h-11 w-full rounded-lg border border-slate-200 bg-porcelain pr-3 pl-10 text-[0.95rem] placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                    />
                </label>
                <Select
                    label="Status akun"
                    value={status}
                    options={statusOptions}
                    onChange={setStatus}
                />
                <Select
                    label="Kategori gender"
                    value={gender}
                    options={genderOptions}
                    onChange={setGender}
                />
                <Select
                    label="Verifikasi wali"
                    value={wali}
                    options={waliOptions}
                    onChange={setWali}
                />
                <AdminButton
                    variant="secondary"
                    icon={SlidersHorizontal}
                    className="h-11"
                    onClick={() => demoAction('Filter lanjutan belum tersedia')}
                >
                    Filter Lanjutan
                </AdminButton>
            </Card>

            {/* Table */}
            <Card className="mt-5 overflow-hidden">
                {visible.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="Tidak ada pengguna yang cocok"
                        description="Coba kata kunci lain atau longgarkan filter status, gender, dan wali."
                        action={
                            <AdminButton onClick={resetFilters}>
                                Reset Filter
                            </AdminButton>
                        }
                    />
                ) : (
                    <table className="w-full text-left">
                        <thead className="border-b border-slate-200 bg-porcelain text-xs font-semibold tracking-[0.06em] text-slate-600 uppercase">
                            <tr>
                                <th scope="col" className="px-5 py-4">
                                    Pengguna & Identitas
                                </th>
                                <th scope="col" className="px-3 py-4">
                                    Kualifikasi KYC & Wali
                                </th>
                                <th scope="col" className="px-3 py-4">
                                    Status Akun
                                </th>
                                <th scope="col" className="px-3 py-4">
                                    Status Ta'aruf
                                </th>
                                <th scope="col" className="px-3 py-4">
                                    Registrasi & Aktivitas
                                </th>
                                <th
                                    scope="col"
                                    className="px-5 py-4 text-right"
                                >
                                    Tindakan
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {visible.map((user) => {
                                const kycStyle = kycStyles[user.kyc.status];
                                const account =
                                    accountStyles[user.account.status];
                                const waliOk = waliVerified.includes(
                                    user.wali.status,
                                );

                                return (
                                    <tr
                                        key={user.id}
                                        className="align-middle hover:bg-porcelain/60"
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <span className="relative">
                                                    <AvatarPlaceholder
                                                        tone={
                                                            user.gender ===
                                                            'akhwat'
                                                                ? 'sand'
                                                                : 'mint'
                                                        }
                                                    />
                                                    <span
                                                        className={cn(
                                                            'absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-white',
                                                            user.account
                                                                .status ===
                                                                'suspended' ||
                                                                user.account
                                                                    .status ===
                                                                    'warning'
                                                                ? 'bg-red-500'
                                                                : 'bg-emerald-500',
                                                        )}
                                                    />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="flex flex-wrap items-center gap-2">
                                                        <span className="font-display text-[1.05rem] font-semibold text-brand-deep">
                                                            {user.name}
                                                        </span>
                                                        <AdminBadge
                                                            tone={
                                                                user.gender ===
                                                                'akhwat'
                                                                    ? 'sand'
                                                                    : 'mint'
                                                            }
                                                            className="rounded px-1.5 py-0 text-[11px]"
                                                        >
                                                            {user.gender ===
                                                            'akhwat'
                                                                ? 'Akhwat'
                                                                : 'Ikhwan'}
                                                        </AdminBadge>
                                                    </p>
                                                    <p className="mt-0.5 text-sm text-slate-600">
                                                        <span className="font-semibold text-brand-deep">
                                                            #{user.id}
                                                        </span>{' '}
                                                        • {user.age} thn •{' '}
                                                        {user.city}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-4">
                                            <div className="flex w-36 flex-col gap-1.5">
                                                <AdminBadge
                                                    tone={kycStyle.tone}
                                                    icon={kycStyle.icon}
                                                    className="rounded-lg py-1 whitespace-normal"
                                                >
                                                    {user.kyc.label}
                                                </AdminBadge>
                                                <AdminBadge
                                                    tone={
                                                        waliOk
                                                            ? 'neutral'
                                                            : 'neutral'
                                                    }
                                                    icon={waliOk ? Phone : Ban}
                                                    className={cn(
                                                        'rounded-lg py-1 whitespace-normal',
                                                        !waliOk &&
                                                            'text-slate-500',
                                                    )}
                                                >
                                                    {user.wali.label}
                                                </AdminBadge>
                                            </div>
                                        </td>
                                        <td className="px-3 py-4">
                                            <AdminBadge
                                                tone={account.tone}
                                                icon={account.icon}
                                                dot={!account.icon}
                                                className="whitespace-normal"
                                            >
                                                {user.account.label}
                                            </AdminBadge>
                                        </td>
                                        <td className="px-3 py-4">
                                            <p
                                                className={cn(
                                                    'flex items-center gap-1.5',
                                                    user.taaruf.tone ===
                                                        'muted' &&
                                                        'text-sm text-slate-500',
                                                    user.taaruf.tone ===
                                                        'danger' &&
                                                        'text-[1.05rem] text-red-700',
                                                    [
                                                        'room',
                                                        'plain',
                                                        'warning',
                                                    ].includes(
                                                        user.taaruf.tone,
                                                    ) &&
                                                        'text-[1.05rem] text-slate-800',
                                                )}
                                            >
                                                {user.taaruf.tone ===
                                                    'room' && (
                                                    <Heart className="size-4" />
                                                )}
                                                {user.taaruf.title}
                                            </p>
                                            {user.taaruf.subtitle && (
                                                <p
                                                    className={cn(
                                                        'mt-0.5 text-xs',
                                                        user.taaruf.tone ===
                                                            'room'
                                                            ? 'text-brand'
                                                            : user.taaruf
                                                                    .tone ===
                                                                'warning'
                                                              ? 'text-red-600'
                                                              : 'text-slate-500',
                                                    )}
                                                >
                                                    {user.taaruf.subtitle}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-3 py-4">
                                            <p className="text-[1.05rem] text-slate-800">
                                                {user.registered}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {user.lastSeen}
                                            </p>
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-1">
                                                {user.action === 'review' ? (
                                                    <Link
                                                        href={kyc().url}
                                                        className="rounded-lg border border-slate-200 bg-porcelain px-3 py-1.5 text-center text-sm font-medium whitespace-nowrap text-slate-800 hover:bg-white"
                                                    >
                                                        Review KYC
                                                    </Link>
                                                ) : (
                                                    <AdminButton
                                                        variant="secondary"
                                                        className="px-3 py-1.5 whitespace-nowrap"
                                                        onClick={() =>
                                                            setSelectedId(
                                                                user.id,
                                                            )
                                                        }
                                                    >
                                                        Detail Profil
                                                    </AdminButton>
                                                )}
                                                {/* Non-modal so focus can move into the summary panel it opens. */}
                                                <DropdownMenu modal={false}>
                                                    <DropdownMenuTrigger
                                                        aria-label={`Tindakan lain untuk ${user.name}`}
                                                        className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-porcelain"
                                                    >
                                                        <EllipsisVertical className="size-4" />
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="bg-white font-jakarta"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setSelectedId(
                                                                    user.id,
                                                                )
                                                            }
                                                        >
                                                            Ringkasan Pengguna
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setSelectedId(
                                                                    user.id,
                                                                )
                                                            }
                                                            className="text-red-700"
                                                        >
                                                            Beri Sanksi…
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}

                <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4">
                    <p className="text-[0.95rem] text-slate-600">
                        {filtering ? (
                            <>
                                Menampilkan{' '}
                                <strong className="text-slate-800">
                                    {visible.length}
                                </strong>{' '}
                                pengguna yang cocok dengan filter
                            </>
                        ) : (
                            <>
                                Menampilkan{' '}
                                <strong className="text-slate-800">
                                    1 – {visible.length}
                                </strong>{' '}
                                dari{' '}
                                <strong className="text-slate-800">
                                    {totalUsers.toLocaleString('en-US')}
                                </strong>{' '}
                                pengguna terdaftar
                            </>
                        )}
                    </p>
                    {!filtering && (
                        <nav
                            aria-label="Halaman"
                            className="flex items-center gap-1"
                        >
                            <button
                                type="button"
                                disabled
                                aria-label="Halaman sebelumnya"
                                className="grid size-9 place-items-center rounded-lg text-slate-300"
                            >
                                <ChevronLeft className="size-4" />
                            </button>
                            <span
                                aria-current="page"
                                className="grid size-9 place-items-center rounded-lg bg-brand-deep text-sm font-semibold text-white"
                            >
                                1
                            </span>
                            {['2', '3', '…', '185'].map((p) =>
                                p === '…' ? (
                                    <span
                                        key={p}
                                        className="px-1 text-slate-400"
                                    >
                                        …
                                    </span>
                                ) : (
                                    <button
                                        key={p}
                                        type="button"
                                        onClick={() =>
                                            demoAction(
                                                `Halaman ${p} belum tersedia`,
                                                'Data contoh hanya berisi satu halaman.',
                                            )
                                        }
                                        className="grid size-9 cursor-pointer place-items-center rounded-lg text-sm text-slate-700 hover:bg-porcelain"
                                    >
                                        {p}
                                    </button>
                                ),
                            )}
                            <button
                                type="button"
                                aria-label="Halaman berikutnya"
                                onClick={() =>
                                    demoAction(
                                        'Halaman berikutnya belum tersedia',
                                        'Data contoh hanya berisi satu halaman.',
                                    )
                                }
                                className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-porcelain"
                            >
                                <ChevronRight className="size-4" />
                            </button>
                        </nav>
                    )}
                </div>
            </Card>

            <UserSummarySheet
                key={selectedId ?? 'closed'}
                user={selected}
                onOpenChange={(open) => !open && setSelectedId(null)}
                onSuspend={suspend}
            />
        </>
    );
}
