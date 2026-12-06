import { Head, Link, router, usePage } from '@inertiajs/react';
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
import { useRef, useState } from 'react';
import { toast } from 'sonner';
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
import { demoAction } from '@/lib/admin-demo';
import { cn } from '@/lib/utils';
import { kyc, users as usersRoute } from '@/routes/admin';
import {
    exportMethod as exportRoute,
    suspend as suspendRoute,
    warn as warnRoute,
} from '@/routes/admin/users';
import type {
    ManagedUser,
    SharedAdmin,
    UserFilters,
    UsersProps,
    UserStat,
} from '@/types';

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
    suspended: { tone: 'red', icon: Hourglass },
    banned: { tone: 'red', icon: Ban },
};

const kycStyles = {
    verified: { tone: 'mint' as const, icon: CircleCheck },
    pending: { tone: 'amber' as const, icon: Hourglass },
    rejected: { tone: 'red' as const, icon: CircleX },
};

const statusOptions = [
    ['all', 'Semua Status Akun'],
    ['active', 'Aktif Penuh'],
    ['review', 'Menunggu Review'],
    ['warning', 'Peringatan'],
    ['suspended', 'Ditangguhkan'],
    ['banned', 'Diblokir'],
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

/** Page buttons: first, last and the pages around the current one. */
function pageNumbers(current: number, last: number): (number | null)[] {
    const pages = new Set([1, last, current - 1, current, current + 1]);
    const sorted = [...pages]
        .filter((n) => n >= 1 && n <= last)
        .sort((a, b) => a - b);

    return sorted.flatMap((n, i) =>
        i > 0 && n - sorted[i - 1] > 1 ? [null, n] : [n],
    );
}

export default function AdminUsers({
    stats,
    filters,
    pagination,
    users,
}: UsersProps) {
    const { admin } = usePage<{ admin: SharedAdmin }>().props;
    const canSanction = admin.permissions.includes('sanctions');
    const [query, setQuery] = useState(filters.q);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const filtering =
        filters.q !== '' ||
        filters.status !== 'all' ||
        filters.gender !== 'all' ||
        filters.wali !== 'all';

    /** Query string for the current filters (+ page), without default values. */
    const params = (next: Partial<UserFilters> = {}, page = 1) => {
        const merged = { ...filters, ...next };

        return Object.fromEntries(
            Object.entries({ ...merged, page }).filter(
                ([key, value]) =>
                    value !== 'all' &&
                    value !== '' &&
                    !(key === 'page' && value === 1),
            ),
        );
    };

    const visit = (next: Partial<UserFilters> = {}, page = 1) =>
        router.get(usersRoute().url, params(next, page), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    const onSearch = (value: string) => {
        setQuery(value);

        if (searchTimer.current) {
            clearTimeout(searchTimer.current);
        }

        searchTimer.current = setTimeout(() => visit({ q: value.trim() }), 350);
    };

    const selected = users.find((u) => u.id === selectedId) ?? null;

    const resetFilters = () => {
        setQuery('');
        visit({ q: '', status: 'all', gender: 'all', wali: 'all' });
    };

    const showErrors = (errors: Record<string, string>) =>
        toast.error(Object.values(errors)[0] ?? 'Tindakan gagal disimpan.');

    const warn = (user: ManagedUser, reason: string) =>
        router.post(
            warnRoute(user.id).url,
            { reason },
            { preserveScroll: true, onError: showErrors },
        );

    const suspend = (user: ManagedUser, reason: string, days: number) =>
        router.post(
            suspendRoute(user.id).url,
            { reason, days },
            { preserveScroll: true, onError: showErrors },
        );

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
                                disabled={pagination.total === 0}
                                onClick={() =>
                                    window.location.assign(
                                        exportRoute({ query: params() }).url,
                                    )
                                }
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
                        onChange={(e) => onSearch(e.target.value)}
                        placeholder="Cari nama, ID, atau kota…"
                        className="h-11 w-full rounded-lg border border-slate-200 bg-porcelain pr-3 pl-10 text-[0.95rem] placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                    />
                </label>
                <Select
                    label="Status akun"
                    value={filters.status}
                    options={statusOptions}
                    onChange={(status) => visit({ status })}
                />
                <Select
                    label="Kategori gender"
                    value={filters.gender}
                    options={genderOptions}
                    onChange={(gender) => visit({ gender })}
                />
                <Select
                    label="Verifikasi wali"
                    value={filters.wali}
                    options={waliOptions}
                    onChange={(wali) => visit({ wali })}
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
                {users.length === 0 ? (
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
                            {users.map((user) => {
                                const kycStyle = kycStyles[user.kyc.status];
                                const account =
                                    accountStyles[user.account.status];
                                const waliOk = user.wali.status === 'verified';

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
                                                            #{user.code}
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
                                                            disabled={
                                                                !canSanction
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
                        {pagination.total === 0 ? (
                            'Tidak ada data'
                        ) : (
                            <>
                                Menampilkan{' '}
                                <strong className="text-slate-800">
                                    {pagination.from} – {pagination.to}
                                </strong>{' '}
                                dari{' '}
                                <strong className="text-slate-800">
                                    {pagination.total.toLocaleString('en-US')}
                                </strong>{' '}
                                {filtering
                                    ? 'pengguna yang cocok dengan filter'
                                    : 'pengguna terdaftar'}
                            </>
                        )}
                    </p>
                    {pagination.lastPage > 1 && (
                        <nav
                            aria-label="Halaman"
                            className="flex items-center gap-1"
                        >
                            <button
                                type="button"
                                disabled={pagination.currentPage === 1}
                                aria-label="Halaman sebelumnya"
                                onClick={() =>
                                    visit({}, pagination.currentPage - 1)
                                }
                                className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-porcelain disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent"
                            >
                                <ChevronLeft className="size-4" />
                            </button>
                            {pageNumbers(
                                pagination.currentPage,
                                pagination.lastPage,
                            ).map((n, i) =>
                                n === null ? (
                                    <span
                                        key={`gap-${i}`}
                                        className="px-1 text-slate-400"
                                    >
                                        …
                                    </span>
                                ) : (
                                    <button
                                        key={n}
                                        type="button"
                                        aria-current={
                                            n === pagination.currentPage
                                                ? 'page'
                                                : undefined
                                        }
                                        onClick={() => visit({}, n)}
                                        className={cn(
                                            'grid size-9 cursor-pointer place-items-center rounded-lg text-sm',
                                            n === pagination.currentPage
                                                ? 'bg-brand-deep font-semibold text-white'
                                                : 'text-slate-700 hover:bg-porcelain',
                                        )}
                                    >
                                        {n}
                                    </button>
                                ),
                            )}
                            <button
                                type="button"
                                disabled={
                                    pagination.currentPage ===
                                    pagination.lastPage
                                }
                                aria-label="Halaman berikutnya"
                                onClick={() =>
                                    visit({}, pagination.currentPage + 1)
                                }
                                className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-porcelain disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent"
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
                canSanction={canSanction}
                onWarn={warn}
                onSuspend={suspend}
            />
        </>
    );
}
