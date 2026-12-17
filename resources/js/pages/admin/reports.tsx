import { Head, router } from '@inertiajs/react';
import {
    Ban,
    BookOpenCheck,
    CircleCheck,
    CircleX,
    Clock,
    Download,
    Flag,
    Gavel,
    History,
    Lightbulb,
    LockKeyhole,
    MessageSquareWarning,
    MessagesSquare,
    Paperclip,
    Search,
    ShieldAlert,
    ShieldCheck,
    SlidersHorizontal,
    TrendingUp,
    TriangleAlert,
    UserCog,
    UserRoundPlus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AdminBadge } from '@/components/admin/admin-badge';
import {
    AdminButton,
    AvatarPlaceholder,
    Card,
    EmptyState,
    ImagePlaceholder,
    PageHeader,
} from '@/components/admin/admin-ui';
import { demoAction } from '@/lib/admin-demo';
import { cn } from '@/lib/utils';
import {
    close as closeRoute,
    escalate as escalateRoute,
} from '@/routes/admin/reports';
import type { ReportsProps, ReportTicket, TicketUrgency } from '@/types';

type Tab = 'all' | 'urgent' | 'investigation' | 'closed';
type Sanction = 'warning' | 'suspend' | 'ban';
type Draft = { sanction: Sanction; days: number; note: string };

const EMPTY_DRAFT: Draft = { sanction: 'warning', days: 7, note: '' };

const urgencyLabel: Record<TicketUrgency, string> = {
    kritis: 'Kritis',
    tinggi: 'Tinggi',
    sedang: 'Sedang',
    rendah: 'Rendah',
};

const urgencyBorder: Record<TicketUrgency, string> = {
    kritis: 'border-l-red-600',
    tinggi: 'border-l-honor',
    sedang: 'border-l-amber-700',
    rendah: 'border-l-brand',
};

const statIcons = {
    open: Flag,
    done: CircleCheck,
    response: Clock,
    top: UserCog,
};

const sanctions: {
    key: Sanction;
    title: string;
    description: string;
    icon: typeof Ban;
    danger?: boolean;
}[] = [
    {
        key: 'warning',
        title: 'Teguran Resmi (Tingkat 1)',
        description:
            "Mengirimkan notifikasi push peringatan keras dan modul edukasi adab ta'aruf.",
        icon: MessageSquareWarning,
    },
    {
        key: 'suspend',
        title: 'Suspend Akun Sementara',
        description:
            "Membekukan ruang ta'aruf dan menyembunyikan profil biodata.",
        icon: LockKeyhole,
    },
    {
        key: 'ban',
        title: 'Banned & Blokir NIK',
        description:
            'Blacklist NIK KTP permanen dari seluruh platform jaringan Zawjan.',
        icon: Ban,
        danger: true,
    },
];

const suspendDays = [7, 14, 30];

function PartyRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-2 text-sm">
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-medium text-slate-800">{value}</dd>
        </div>
    );
}

export default function AdminReports({
    stats,
    closedTotal,
    canSanction,
    tickets: open,
    closed,
}: ReportsProps) {
    const [tab, setTab] = useState<Tab>('all');
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(
        open[0]?.id ?? null,
    );
    const [busy, setBusy] = useState(false);
    // Sanction choice and note are kept per ticket, so a draft written for one
    // ticket can never be executed against another one.
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});

    const counts = {
        all: open.length,
        urgent: open.filter((t) => t.status === 'urgent').length,
        investigation: open.filter((t) => t.status === 'investigation').length,
        closed: closedTotal,
    };
    const kritis = open.filter((t) => t.urgency === 'kritis').length;

    const list = useMemo(() => {
        const source = tab === 'closed' ? closed : open;
        const q = query.trim().toLowerCase();

        return source.filter(
            (t) =>
                (tab === 'all' || tab === 'closed' || t.status === tab) &&
                (q === '' ||
                    [
                        t.id,
                        t.title,
                        t.reporter.name,
                        t.reported.name,
                        t.reported.id,
                    ]
                        .filter(Boolean)
                        .some((v) => String(v).toLowerCase().includes(q))),
        );
    }, [tab, open, closed, query]);

    const selected = list.find((t) => t.id === selectedId) ?? list[0] ?? null;
    const isOpen = selected !== null && open.some((t) => t.id === selected.id);
    const flagged =
        selected?.transcript.some(
            (e) => e.kind === 'system' || (e.kind === 'message' && e.flagged),
        ) ?? false;

    const draft: Draft = (selected && drafts[selected.id]) || EMPTY_DRAFT;
    const { sanction, days, note } = draft;
    const updateDraft = (patch: Partial<Draft>) => {
        if (!selected) {
            return;
        }

        setDrafts((all) => ({
            ...all,
            [selected.id]: { ...(all[selected.id] ?? EMPTY_DRAFT), ...patch },
        }));
    };
    const setSanction = (value: Sanction) => updateDraft({ sanction: value });
    const setDays = (value: number) => updateDraft({ days: value });
    const setNote = (value: string) => updateDraft({ note: value });

    const select = (id: string) => setSelectedId(id);

    const showErrors = (errors: Record<string, string>) =>
        toast.error(Object.values(errors)[0] ?? 'Tindakan gagal disimpan.');

    const requestOptions = {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => setBusy(false),
        onError: showErrors,
    };

    const close = (ticket: ReportTicket, outcome: 'sanction' | 'dismiss') => {
        const next = open.find((t) => t.id !== ticket.id);

        router.post(
            closeRoute(ticket.reportId).url,
            {
                outcome,
                sanction: outcome === 'sanction' ? sanction : null,
                days:
                    outcome === 'sanction' && sanction === 'suspend'
                        ? days
                        : null,
                note,
            },
            {
                ...requestOptions,
                onSuccess: () => {
                    setSelectedId(next?.id ?? null);
                    setDrafts(({ [ticket.id]: _done, ...others }) => others);
                },
            },
        );
    };

    const escalate = (ticket: ReportTicket) =>
        router.post(escalateRoute(ticket.reportId).url, {}, requestOptions);

    const tabs: [Tab, string, number][] = [
        ['all', 'Semua Tiket', counts.all],
        ['urgent', 'Butuh Tindakan Cepat', counts.urgent],
        ['investigation', 'Dalam Investigasi', counts.investigation],
        ['closed', 'Riwayat Selesai', counts.closed],
    ];

    return (
        <>
            <Head title="Laporan Pengguna" />

            <PageHeader
                eyebrow="Biro Pengawasan & Adab Syar'i"
                eyebrowIcon={ShieldCheck}
                title="Panel Penanganan Laporan"
                description="Kelola tiket pengaduan pelanggaran adab ta'aruf, investigasi bukti chat, dan eksekusi sanksi berjenjang."
                actions={
                    <>
                        <AdminButton
                            icon={Download}
                            onClick={() =>
                                demoAction('Rekap bulanan belum tersedia')
                            }
                        >
                            Unduh Rekap Bulanan
                        </AdminButton>
                        <AdminButton
                            variant="primary"
                            icon={BookOpenCheck}
                            onClick={() =>
                                demoAction('Panduan SOP belum tersedia')
                            }
                        >
                            Panduan SOP Moderasi
                        </AdminButton>
                    </>
                }
            />

            {/* Stats */}
            <section
                className="mt-5 grid grid-cols-4 gap-4"
                aria-label="Ringkasan laporan"
            >
                {stats.map((stat) => {
                    const Icon = statIcons[stat.key];

                    return (
                        <Card key={stat.key} className="px-5 py-4">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold tracking-[0.08em] text-slate-600 uppercase">
                                    {stat.label}
                                </p>
                                <span
                                    className={cn(
                                        'grid size-8 place-items-center rounded-lg',
                                        stat.key === 'open'
                                            ? 'bg-red-50 text-red-600'
                                            : stat.key === 'top'
                                              ? 'bg-amber-50 text-honor'
                                              : 'bg-slate-100 text-brand-deep',
                                    )}
                                >
                                    <Icon className="size-4" />
                                </span>
                            </div>
                            {stat.key === 'top' ? (
                                <>
                                    <p className="mt-4 text-[1.05rem] font-semibold text-slate-800">
                                        {stat.value}
                                    </p>
                                    <div className="mt-1 flex items-center gap-3">
                                        <span className="text-xs whitespace-nowrap text-honor">
                                            {stat.note}
                                        </span>
                                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                            <span
                                                className="block h-full rounded-full bg-honor"
                                                style={{
                                                    width: `${stat.share ?? 0}%`,
                                                }}
                                            />
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <p className="mt-3 flex items-baseline gap-1.5">
                                        <span className="font-display text-3xl font-semibold text-slate-900">
                                            {stat.key === 'open'
                                                ? open.length
                                                : stat.value}
                                        </span>
                                        <span className="text-sm text-slate-600">
                                            {stat.unit}
                                        </span>
                                    </p>
                                    {stat.key === 'open' ? (
                                        <div className="mt-1 flex gap-1.5">
                                            <AdminBadge
                                                tone="kritis"
                                                className="rounded-md"
                                            >
                                                {kritis} Kritis
                                            </AdminBadge>
                                            <AdminBadge
                                                tone="sand"
                                                className="rounded-md"
                                            >
                                                {open.length - kritis} Lainnya
                                            </AdminBadge>
                                        </div>
                                    ) : (
                                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                                            {stat.key === 'done' ? (
                                                <TrendingUp className="size-3.5" />
                                            ) : (
                                                <span className="size-1.5 rounded-full bg-brand" />
                                            )}
                                            {stat.note}
                                        </p>
                                    )}
                                </>
                            )}
                        </Card>
                    );
                })}
            </section>

            {/* Tabs + search */}
            <div className="mt-5 flex items-center gap-3">
                <Card className="flex gap-1 p-1">
                    {tabs.map(([key, label, count]) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={tab === key}
                            onClick={() => setTab(key)}
                            className={cn(
                                'flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm whitespace-nowrap',
                                tab === key
                                    ? 'bg-brand-deep font-medium text-white'
                                    : 'text-slate-700 hover:bg-porcelain',
                            )}
                        >
                            {label}
                            <span
                                className={cn(
                                    'rounded-full px-1.5 text-xs',
                                    tab === key
                                        ? 'bg-white/20'
                                        : key === 'urgent'
                                          ? 'bg-red-50 text-red-700'
                                          : 'bg-slate-100 text-slate-600',
                                )}
                            >
                                {count}
                            </span>
                        </button>
                    ))}
                </Card>
                <label className="relative flex-1">
                    <span className="sr-only">Cari tiket</span>
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Cari ID tiket, nama, atau ID user…"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                    />
                </label>
                <button
                    type="button"
                    aria-label="Filter lanjutan"
                    onClick={() => demoAction('Filter lanjutan belum tersedia')}
                    className="grid size-11 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-porcelain"
                >
                    <SlidersHorizontal className="size-4" />
                </button>
            </div>

            <div className="mt-5 grid grid-cols-[400px_minmax(0,1fr)] items-start gap-5">
                {/* Ticket queue */}
                <div>
                    <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold tracking-[0.08em] text-slate-600 uppercase">
                            {tab === 'closed'
                                ? 'Riwayat Selesai Terbaru'
                                : 'Antrean Aduan Aktif'}
                        </p>
                        <p className="text-xs font-medium text-brand">
                            Urut: Prioritas Kritis
                        </p>
                    </div>

                    {list.length === 0 ? (
                        <Card>
                            <EmptyState
                                icon={tab === 'closed' ? History : Flag}
                                title={
                                    query
                                        ? 'Tidak ada tiket yang cocok'
                                        : tab === 'closed'
                                          ? 'Belum ada tiket yang ditutup'
                                          : 'Tidak ada aduan aktif'
                                }
                                description={
                                    query
                                        ? 'Coba ID tiket, nama, atau ID user lain.'
                                        : tab === 'closed'
                                          ? 'Tiket yang dibatalkan atau dieksekusi akan muncul di sini.'
                                          : 'Semua laporan di kategori ini sudah ditangani.'
                                }
                            />
                        </Card>
                    ) : (
                        <ul className="space-y-3">
                            {list.map((t) => (
                                <li key={t.id}>
                                    <button
                                        type="button"
                                        onClick={() => select(t.id)}
                                        aria-current={
                                            selected?.id === t.id
                                                ? 'true'
                                                : undefined
                                        }
                                        className={cn(
                                            'w-full cursor-pointer rounded-xl border border-l-4 bg-white p-4 text-left shadow-xs transition-colors',
                                            urgencyBorder[t.urgency],
                                            selected?.id === t.id
                                                ? 'border-y-slate-300 border-r-slate-300 ring-2 ring-brand-deep/15'
                                                : 'border-y-slate-200 border-r-slate-200 hover:border-r-slate-300',
                                        )}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={cn(
                                                    'text-sm font-semibold',
                                                    t.urgency === 'kritis'
                                                        ? 'text-red-700'
                                                        : 'text-slate-700',
                                                )}
                                            >
                                                #{t.id}
                                            </span>
                                            <AdminBadge
                                                tone={t.urgency}
                                                dot={t.urgency === 'kritis'}
                                                className="rounded-md"
                                            >
                                                {urgencyLabel[t.urgency]}
                                            </AdminBadge>
                                            <span className="ml-auto flex items-center gap-1 text-xs text-slate-500">
                                                <History className="size-3.5" />
                                                {t.time}
                                            </span>
                                        </div>
                                        <p className="mt-2 font-display text-[1.05rem] leading-snug font-semibold text-slate-900">
                                            {t.title}
                                        </p>
                                        <dl className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
                                            <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">
                                                    Pelapor:
                                                </dt>
                                                <dd
                                                    className={cn(
                                                        'text-right',
                                                        t.reporter.id === null
                                                            ? 'text-brand'
                                                            : 'text-slate-800',
                                                    )}
                                                >
                                                    {t.reporter.anonymous
                                                        ? `${t.reporter.gender === 'akhwat' ? 'Akhwat' : 'Ikhwan'} Anonim`
                                                        : t.reporter.name}
                                                    {t.reporter.id &&
                                                        ` (#${t.reporter.id})`}
                                                </dd>
                                            </div>
                                            <div className="flex justify-between gap-2">
                                                <dt className="text-slate-500">
                                                    Terlapor:
                                                </dt>
                                                <dd className="text-right text-slate-800">
                                                    {t.reported.name} (#
                                                    {t.reported.id})
                                                </dd>
                                            </div>
                                        </dl>
                                        <p className="mt-2 flex items-center justify-between text-xs text-slate-500">
                                            <span>
                                                {t.room
                                                    ? `Ruang Ta'aruf #${t.room}`
                                                    : `Kategori: ${t.category}`}
                                            </span>
                                            <span className="font-medium text-brand-deep">
                                                Buka Berkas →
                                            </span>
                                        </p>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="mt-4 rounded-xl border border-brand/15 bg-mint/60 p-4 text-sm text-slate-700">
                        <p className="flex gap-2">
                            <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-deep" />
                            <span>
                                <strong className="text-brand-deep">
                                    Catatan Fikih Ta'aruf:
                                </strong>{' '}
                                Menjaga kerahasiaan nomor pribadi di luar
                                pengawasan perantara adalah langkah preventif
                                (sadd adz-dzari'ah) demi mencegah fitnah dan
                                khalwat virtual.
                            </span>
                        </p>
                    </div>
                </div>

                {/* Investigation */}
                {selected === null ? (
                    <Card>
                        <EmptyState
                            icon={ShieldAlert}
                            title="Tidak ada tiket yang dipilih"
                            description="Pilih tiket di antrean untuk membuka berkas investigasi."
                        />
                    </Card>
                ) : (
                    <Card className="p-6">
                        <div className="flex items-start gap-4 border-b border-slate-100 pb-5">
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600">
                                <ShieldAlert className="size-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="font-display text-2xl font-semibold text-brand-deep">
                                        Investigasi Tiket #{selected.id}
                                    </h2>
                                    <AdminBadge
                                        tone={isOpen ? 'mint' : 'neutral'}
                                    >
                                        {!isOpen
                                            ? 'Tiket Ditutup'
                                            : selected.escalated
                                              ? 'Dieskalasi ke Dewan Syariah'
                                              : 'Penyelidikan Aktif'}
                                    </AdminBadge>
                                </div>
                                <p className="mt-1 text-sm text-slate-600">
                                    {selected.room ? (
                                        <>
                                            Ruang Ta'aruf:{' '}
                                            <strong>#{selected.room}</strong>
                                        </>
                                    ) : (
                                        <>
                                            Kategori:{' '}
                                            <strong>{selected.category}</strong>
                                        </>
                                    )}
                                    {selected.companion && (
                                        <>
                                            {' '}
                                            • Moderator Pendamping:{' '}
                                            <strong>
                                                {selected.companion}
                                            </strong>
                                        </>
                                    )}
                                </p>
                            </div>
                            {isOpen && (
                                <span className="shrink-0 rounded-lg border border-slate-200 bg-porcelain px-3 py-2 text-sm text-slate-700">
                                    Tenggat SLA: {selected.sla}
                                </span>
                            )}
                        </div>

                        {/* Parties */}
                        <div className="mt-5 grid grid-cols-2 gap-4">
                            <div className="rounded-xl border border-slate-200 bg-porcelain p-4">
                                <div className="flex items-center gap-3">
                                    <AvatarPlaceholder
                                        initials={selected.reporter.initials}
                                        tone="mint"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="flex items-center gap-2 font-semibold whitespace-nowrap text-slate-800">
                                            {selected.reporter.name}
                                            {selected.reporter.gender && (
                                                <AdminBadge
                                                    tone={
                                                        selected.reporter
                                                            .gender === 'akhwat'
                                                            ? 'sand'
                                                            : 'mint'
                                                    }
                                                    className="rounded px-1.5 text-[11px]"
                                                >
                                                    {selected.reporter
                                                        .gender === 'akhwat'
                                                        ? 'Akhwat'
                                                        : 'Ikhwan'}
                                                </AdminBadge>
                                            )}
                                        </p>
                                        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                            {selected.reporter.id
                                                ? `ID: #${selected.reporter.id}`
                                                : 'Deteksi otomatis'}
                                            {selected.reporter.credible !==
                                                null && (
                                                <AdminBadge
                                                    tone="mint"
                                                    icon={CircleCheck}
                                                >
                                                    {selected.reporter.credible}
                                                    % Kredibel
                                                </AdminBadge>
                                            )}
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
                                    <p className="text-xs font-semibold text-slate-600">
                                        Kronologi Pengaduan:
                                    </p>
                                    <p className="mt-1 text-[0.95rem] leading-relaxed text-slate-800">
                                        "{selected.chronology}"
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
                                <div className="flex items-center gap-3">
                                    <AvatarPlaceholder
                                        initials={selected.reported.initials}
                                        tone="red"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="flex items-center gap-2 font-semibold whitespace-nowrap text-slate-800">
                                            {selected.reported.name}
                                            <AdminBadge
                                                tone="sand"
                                                className="rounded px-1.5 text-[11px]"
                                            >
                                                {selected.reported.gender ===
                                                'akhwat'
                                                    ? 'Akhwat'
                                                    : 'Ikhwan'}
                                            </AdminBadge>
                                        </p>
                                        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                            ID: #{selected.reported.id}
                                            <AdminBadge
                                                tone={
                                                    selected.reported.warnings >
                                                    0
                                                        ? 'red'
                                                        : 'neutral'
                                                }
                                            >
                                                {selected.reported.warnings}{' '}
                                                Teguran Sebelumnya
                                            </AdminBadge>
                                        </p>
                                    </div>
                                </div>
                                <dl className="mt-4 space-y-2 rounded-lg border border-red-100 bg-white p-3">
                                    <PartyRow
                                        label="Verifikasi Identitas:"
                                        value={selected.reported.identity}
                                    />
                                    <PartyRow
                                        label="Kontak Wali / Murabbi:"
                                        value={selected.reported.waliContact}
                                    />
                                </dl>
                            </div>
                        </div>

                        {/* Transcript */}
                        <div className="mt-6">
                            <div className="flex items-center justify-between">
                                <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-slate-700 uppercase">
                                    <MessagesSquare className="size-4" />
                                    Transkrip Obrolan & Bukti Pelanggaran
                                </p>
                                {flagged && (
                                    <AdminBadge tone="red" dot>
                                        Sensor Algoritma Terdeteksi
                                    </AdminBadge>
                                )}
                            </div>
                            <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-porcelain p-4">
                                {selected.transcript.length === 0 &&
                                    !selected.attachment && (
                                        <p className="py-4 text-center text-sm text-slate-500">
                                            Tidak ada transkrip obrolan untuk
                                            laporan ini.
                                        </p>
                                    )}
                                {selected.transcript.map((entry, i) =>
                                    entry.kind === 'system' ? (
                                        <div key={i}>
                                            <p className="flex items-start justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-center text-sm text-red-700">
                                                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                                                {entry.text}
                                            </p>
                                            <p className="mt-1 text-center text-[11px] text-slate-500">
                                                {entry.source}
                                            </p>
                                        </div>
                                    ) : (
                                        <div key={i}>
                                            <p
                                                className={cn(
                                                    'text-sm font-medium',
                                                    entry.flagged
                                                        ? 'text-red-700'
                                                        : 'text-slate-700',
                                                )}
                                            >
                                                {entry.author}{' '}
                                                <span className="text-xs font-normal text-slate-400">
                                                    {entry.time}
                                                </span>
                                            </p>
                                            <p
                                                className={cn(
                                                    'mt-1 max-w-[85%] rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-800',
                                                    entry.flagged
                                                        ? 'border-red-200'
                                                        : 'border-slate-200',
                                                )}
                                            >
                                                {entry.text}
                                            </p>
                                        </div>
                                    ),
                                )}
                                {selected.attachment && (
                                    <div>
                                        <p className="mb-2 flex items-center justify-end gap-1 text-sm font-medium text-brand-deep">
                                            <Paperclip className="size-4" />
                                            Bukti Lampiran Pelapor
                                        </p>
                                        {selected.attachmentUrl ? (
                                            <a
                                                href={selected.attachmentUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="block overflow-hidden rounded-xl border border-slate-200 bg-white"
                                            >
                                                <img
                                                    src={selected.attachmentUrl}
                                                    alt="Bukti lampiran pelapor"
                                                    className="max-h-56 w-full object-contain"
                                                />
                                            </a>
                                        ) : (
                                            <ImagePlaceholder
                                                label="Tangkapan layar bukti"
                                                hint="Pratinjau lampiran akan tampil setelah terhubung storage"
                                                className="h-28"
                                            />
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Sanctions */}
                        {isOpen ? (
                            <div className="mt-6 border-t border-slate-100 pt-5">
                                <div className="flex items-start justify-between gap-4">
                                    <p className="text-xs font-semibold tracking-[0.08em] text-slate-700 uppercase">
                                        Tentukan Sanksi Administratif Berjenjang
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Pilih tingkatan hukuman sesuai bobot
                                        pelanggaran
                                    </p>
                                </div>
                                <fieldset className="mt-3 grid grid-cols-3 gap-3">
                                    <legend className="sr-only">
                                        Tingkat sanksi
                                    </legend>
                                    {sanctions.map((s) => (
                                        <label
                                            key={s.key}
                                            className={cn(
                                                'relative flex cursor-pointer flex-col rounded-xl border p-4',
                                                sanction === s.key
                                                    ? s.danger
                                                        ? 'border-red-400 ring-2 ring-red-100'
                                                        : 'border-brand-deep ring-2 ring-mint'
                                                    : 'border-slate-200 hover:border-slate-300',
                                            )}
                                        >
                                            <input
                                                type="radio"
                                                name="sanction"
                                                value={s.key}
                                                checked={sanction === s.key}
                                                onChange={() =>
                                                    setSanction(s.key)
                                                }
                                                className="peer sr-only"
                                            />
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    'absolute top-4 right-4 grid size-5 place-items-center rounded-full border-2 peer-focus-visible:ring-4 peer-focus-visible:ring-mint',
                                                    sanction === s.key
                                                        ? 'border-brand-deep'
                                                        : 'border-slate-300 bg-white',
                                                )}
                                            >
                                                {sanction === s.key && (
                                                    <span className="size-2.5 rounded-full bg-brand-deep" />
                                                )}
                                            </span>
                                            <span
                                                className={cn(
                                                    'grid size-9 place-items-center rounded-lg',
                                                    s.danger
                                                        ? 'bg-red-50 text-red-600'
                                                        : 'bg-amber-50 text-honor',
                                                )}
                                            >
                                                <s.icon className="size-4" />
                                            </span>
                                            <span
                                                className={cn(
                                                    'mt-3 font-semibold',
                                                    s.danger
                                                        ? 'text-red-700'
                                                        : 'text-slate-800',
                                                )}
                                            >
                                                {s.title}
                                            </span>
                                            <span className="mt-1 text-xs text-slate-500">
                                                {s.description}
                                            </span>
                                            {s.key === 'suspend' && (
                                                <span className="mt-3 flex gap-1.5">
                                                    {suspendDays.map((d) => (
                                                        <button
                                                            key={d}
                                                            type="button"
                                                            aria-pressed={
                                                                sanction ===
                                                                    'suspend' &&
                                                                days === d
                                                            }
                                                            onClick={() => {
                                                                setSanction(
                                                                    'suspend',
                                                                );
                                                                setDays(d);
                                                            }}
                                                            className={cn(
                                                                'cursor-pointer rounded-md px-2 py-1 text-xs',
                                                                sanction ===
                                                                    'suspend' &&
                                                                    days === d
                                                                    ? 'bg-brand-deep text-white'
                                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                                                            )}
                                                        >
                                                            {d} Hari
                                                        </button>
                                                    ))}
                                                </span>
                                            )}
                                        </label>
                                    ))}
                                </fieldset>

                                <label className="mt-5 block">
                                    <span className="text-sm font-semibold text-slate-800">
                                        Catatan Penindakan Moderator / Rationale
                                        Hukum
                                    </span>
                                    <textarea
                                        value={note}
                                        onChange={(e) =>
                                            setNote(e.target.value)
                                        }
                                        placeholder="Tuliskan justifikasi syar'i dan administratif penindakan (misal: Terbukti berusaha memotong proses Ta'aruf resmi di luar pantauan wali/moderator)…"
                                        className="mt-2 h-24 w-full resize-none rounded-xl border border-slate-200 bg-porcelain p-3 text-sm placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                                    />
                                </label>
                                {!canSanction && (
                                    <p className="mt-1 text-xs text-honor">
                                        Peran Anda dapat menyelidiki dan
                                        mengeskalasi, tetapi tidak dapat
                                        mengeksekusi sanksi.
                                    </p>
                                )}
                                {canSanction && !note.trim() && (
                                    <p className="mt-1 text-xs text-honor">
                                        Catatan wajib diisi sebelum eksekusi
                                        sanksi atau pembatalan laporan.
                                    </p>
                                )}

                                <div className="mt-5 flex flex-wrap items-center gap-3">
                                    <AdminButton
                                        icon={CircleX}
                                        disabled={
                                            !canSanction || busy || !note.trim()
                                        }
                                        onClick={() =>
                                            close(selected, 'dismiss')
                                        }
                                    >
                                        Batalkan Laporan (Tidak Terbukti)
                                    </AdminButton>
                                    <AdminButton
                                        variant="secondary"
                                        icon={UserRoundPlus}
                                        disabled={busy || selected.escalated}
                                        onClick={() => escalate(selected)}
                                    >
                                        {selected.escalated
                                            ? 'Sudah Dieskalasi'
                                            : 'Eskalasi ke Dewan Syariah'}
                                    </AdminButton>
                                    <AdminButton
                                        variant="danger"
                                        icon={Gavel}
                                        disabled={
                                            !canSanction || busy || !note.trim()
                                        }
                                        className="ml-auto"
                                        onClick={() =>
                                            close(selected, 'sanction')
                                        }
                                    >
                                        Eksekusi Sanksi & Tutup Tiket
                                    </AdminButton>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-6 rounded-xl border border-slate-200 bg-porcelain p-4 text-sm text-slate-700">
                                <p className="flex items-center gap-2 font-medium">
                                    <CircleCheck className="size-4 text-brand" />
                                    Tiket ini sudah ditutup.
                                </p>
                                {selected.resolution && (
                                    <p className="mt-2 text-slate-600">
                                        Catatan penindakan:{' '}
                                        {selected.resolution}
                                    </p>
                                )}
                            </div>
                        )}
                    </Card>
                )}
            </div>
        </>
    );
}
