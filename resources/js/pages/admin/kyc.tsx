import { Head } from '@inertiajs/react';
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    CircleX,
    ClipboardCheck,
    Download,
    FileUp,
    Gavel,
    History,
    IdCard,
    NotebookPen,
    ScanFace,
    Search,
    ShieldCheck,
    UsersRound,
    Zap,
} from 'lucide-react';
import { router } from '@inertiajs/react';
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
import { decide as decideRoute, note as noteRoute } from '@/routes/admin/kyc';
import type { KycApplicant, KycProps } from '@/types';

type Tab = 'all' | 'priority' | 'ikhwan' | 'akhwat' | 'approved';

const PAGE_SIZE = 4;

function GenderTag({ gender }: { gender: KycApplicant['gender'] }) {
    if (!gender) return <span>Belum tercatat</span>;
    return (
        <AdminBadge
            tone={gender === 'akhwat' ? 'sand' : 'mint'}
            className="rounded-md"
        >
            {gender === 'akhwat' ? 'Akhwat' : 'Ikhwan'}
        </AdminBadge>
    );
}

function Row({
    label,
    value,
    strong,
}: {
    label: string;
    value: string;
    strong?: boolean;
}) {
    return (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 text-sm">
            <dt className="text-slate-500">{label}</dt>
            <dd
                className={cn(
                    'text-slate-800',
                    strong && 'font-semibold text-brand-deep',
                )}
            >
                {value}
            </dd>
        </div>
    );
}

export default function AdminKyc({
    shift,
    canDecide,
    applicants: queue,
    approved,
}: KycProps) {
    const [tab, setTab] = useState<Tab>('all');
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<number | null>(
        queue[0]?.id ?? null,
    );
    // Unsaved checklist ticks and note drafts, per file (server data is the default).
    const [checks, setChecks] = useState<
        Record<number, Record<string, boolean>>
    >({});
    const [notes, setNotes] = useState<Record<number, string>>({});
    const [busy, setBusy] = useState(false);

    const [page, setPage] = useState(1);

    // Tab counts come from the queue itself, so they always match the list.
    const counts = {
        all: queue.length,
        priority: queue.filter((a) => a.priority).length,
        ikhwan: queue.filter((a) => a.gender === 'ikhwan').length,
        akhwat: queue.filter((a) => a.gender === 'akhwat').length,
    };

    const list = useMemo(() => {
        const source = tab === 'approved' ? approved : queue;
        const q = query.trim().toLowerCase();

        return source.filter(
            (a) =>
                (tab !== 'priority' || a.priority) &&
                (tab !== 'ikhwan' || a.gender === 'ikhwan') &&
                (tab !== 'akhwat' || a.gender === 'akhwat') &&
                (q === '' ||
                    [a.name, a.nik, a.email].some((v) =>
                        v.toLowerCase().includes(q),
                    )),
        );
    }, [tab, queue, approved, query]);

    const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const currentPage = Math.min(page, pageCount);
    const firstIndex = (currentPage - 1) * PAGE_SIZE;
    const pageItems = list.slice(firstIndex, firstIndex + PAGE_SIZE);

    const selected =
        list.find((a) => a.id === selectedId) ?? pageItems[0] ?? null;
    const selectedChecks: Record<string, boolean> = selected
        ? (checks[selected.id] ??
          Object.fromEntries(selected.checklist.map((c) => [c.key, c.checked])))
        : {};
    const passed = selected
        ? selected.checklist.filter((c) => selectedChecks[c.key]).length
        : 0;
    const allPassed = selected !== null && passed === selected.checklist.length;
    const inQueue =
        selected !== null && queue.some((a) => a.id === selected.id);
    const noteDraft = selected
        ? (notes[selected.id] ?? selected.note ?? '')
        : '';

    const showErrors = (errors: Record<string, string>) =>
        toast.error(Object.values(errors)[0] ?? 'Keputusan gagal disimpan.');

    const decide = (
        applicant: KycApplicant,
        outcome: 'approve' | 'reject' | 'reupload',
    ) => {
        const checked = applicant.checklist
            .filter((c) => selectedChecks[c.key])
            .map((c) => c.key);
        const next = queue.find((a) => a.id !== applicant.id);

        router.post(
            decideRoute(applicant.id).url,
            {
                decision: outcome,
                checklist: checked,
                note: notes[applicant.id] ?? null,
            },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => setSelectedId(next?.id ?? null),
                onError: showErrors,
            },
        );
    };

    const saveNote = (applicant: KycApplicant) =>
        router.post(
            noteRoute(applicant.id).url,
            { note: noteDraft },
            { preserveScroll: true, onError: showErrors },
        );

    const tabs: [Tab, string, number | null][] = [
        ['all', 'Semua Antrean', counts.all],
        ['priority', 'Prioritas Tinggi', counts.priority],
        ['ikhwan', 'KTP Ikhwan', counts.ikhwan],
        ['akhwat', 'KTP Akhwat', counts.akhwat],
        ['approved', 'Riwayat Disetujui', approved.length || null],
    ];

    return (
        <>
            <Head title="Verifikasi KYC" />

            <PageHeader
                eyebrow="Modul Kepatuhan & Adab Ta'aruf"
                eyebrowIcon={ShieldCheck}
                title="Persetujuan & Verifikasi KYC"
                description="Review dokumen identitas KTP dan foto selfie syar'i untuk verifikasi akun ta'aruf resmi."
                actions={
                    <>
                        <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-porcelain px-3 py-2 text-sm text-slate-600">
                            <span className="size-2 rounded-full bg-brand-deep" />
                            Sesi Aktif:{' '}
                            <strong className="font-semibold text-slate-800">
                                {shift}
                            </strong>
                        </span>
                        <AdminButton
                            icon={CalendarDays}
                            onClick={() =>
                                demoAction('Filter tanggal belum tersedia')
                            }
                        >
                            Filter Tanggal
                        </AdminButton>
                        <AdminButton
                            icon={Download}
                            onClick={() =>
                                demoAction('Ekspor log belum tersedia')
                            }
                        >
                            Export Log
                        </AdminButton>
                    </>
                }
            />

            {/* Tabs + search */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <div
                    role="tablist"
                    aria-label="Kategori antrean"
                    className="flex flex-wrap gap-2"
                >
                    {tabs.map(([key, label, count]) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={tab === key}
                            onClick={() => {
                                setTab(key);
                                setPage(1);
                            }}
                            className={cn(
                                'flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium',
                                tab === key
                                    ? 'border-brand-deep bg-brand-deep text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                            )}
                        >
                            {key === 'priority' && (
                                <span className="size-2 rounded-full bg-red-600" />
                            )}
                            {label}
                            {count !== null && (
                                <span
                                    className={cn(
                                        'rounded-full px-1.5 text-xs',
                                        tab === key
                                            ? 'bg-white/20'
                                            : key === 'priority'
                                              ? 'bg-red-50 text-red-700'
                                              : 'bg-mint text-brand-deep',
                                    )}
                                >
                                    {count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
                <label className="relative ml-auto min-w-64 flex-1">
                    <span className="sr-only">Cari pendaftar</span>
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Cari nama, NIK, atau email…"
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-10 text-sm placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                    />
                </label>
            </div>

            <div className="mt-5 grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5">
                {/* Queue */}
                <div>
                    <div className="mb-3 flex items-center gap-2">
                        <h2 className="font-display text-lg font-semibold whitespace-nowrap text-brand-deep">
                            {tab === 'approved'
                                ? 'Riwayat Disetujui'
                                : 'Antrean Masuk'}
                        </h2>
                        <AdminBadge tone="mint" className="rounded-md">
                            Live Sync
                        </AdminBadge>
                        <AdminBadge tone="mint" className="rounded-md">
                            {list.length} Siap Diperiksa
                        </AdminBadge>
                    </div>

                    {list.length === 0 ? (
                        <Card>
                            <EmptyState
                                title={
                                    query
                                        ? 'Tidak ada pendaftar yang cocok'
                                        : tab === 'approved'
                                          ? 'Belum ada yang disetujui'
                                          : 'Antrean kosong'
                                }
                                description={
                                    query
                                        ? 'Coba nama, NIK, atau email lain.'
                                        : tab === 'approved'
                                          ? 'Berkas KYC yang disetujui akan muncul di sini.'
                                          : 'Semua berkas di kategori ini sudah diputuskan.'
                                }
                            />
                        </Card>
                    ) : (
                        <ul className="space-y-3">
                            {pageItems.map((a) => (
                                <li key={a.id}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedId(a.id)}
                                        aria-current={
                                            selected?.id === a.id
                                                ? 'true'
                                                : undefined
                                        }
                                        className={cn(
                                            'w-full cursor-pointer rounded-xl border-2 bg-white p-3 text-left transition-colors',
                                            selected?.id === a.id
                                                ? 'border-brand-deep'
                                                : 'border-transparent shadow-xs ring-1 ring-slate-200 hover:ring-slate-300',
                                        )}
                                    >
                                        <div className="flex items-start gap-3">
                                            <AvatarPlaceholder
                                                size="md"
                                                tone={
                                                    a.gender === 'akhwat'
                                                        ? 'sand'
                                                        : 'mint'
                                                }
                                                className="rounded-lg"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="flex items-center gap-1 font-display font-semibold text-brand-deep">
                                                    <span className="truncate">
                                                        {a.name}
                                                    </span>
                                                    {a.priority && (
                                                        <Zap
                                                            className="size-3.5 shrink-0 text-brand"
                                                            aria-label="Prioritas"
                                                        />
                                                    )}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {a.synthetic ? 'Identitas uji' : 'NIK: ' + a.nik}
                                                </p>
                                            </div>
                                            <span
                                                className={cn(
                                                    'shrink-0 rounded-full px-2 py-0.5 text-xs',
                                                    a.priority
                                                        ? 'bg-red-50 text-red-700'
                                                        : 'bg-porcelain text-slate-600 ring-1 ring-slate-200',
                                                )}
                                            >
                                                {a.submitted}
                                            </span>
                                        </div>
                                        <div className="mt-3 flex items-center gap-2 rounded-lg bg-porcelain px-2 py-1.5 text-xs text-slate-500">
                                            <GenderTag gender={a.gender} />
                                            <span className="whitespace-nowrap">
                                                {a.age} thn
                                            </span>
                                            •
                                            <span className="truncate">
                                                {a.city}
                                            </span>
                                            <span className="ml-auto rounded-md bg-mint px-1.5 py-0.5 font-medium whitespace-nowrap text-brand-deep">
                                                {a.tag}
                                            </span>
                                        </div>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {list.length > 0 && (
                        <Card className="mt-3 flex items-center justify-between px-4 py-3">
                            <p className="text-sm text-slate-600">
                                Menampilkan {firstIndex + 1}–
                                {firstIndex + pageItems.length} dari{' '}
                                {list.length} antrean
                            </p>
                            {pageCount > 1 && (
                                <nav
                                    aria-label="Halaman antrean"
                                    className="flex items-center gap-1"
                                >
                                    <button
                                        type="button"
                                        disabled={currentPage === 1}
                                        aria-label="Halaman sebelumnya"
                                        onClick={() => setPage(currentPage - 1)}
                                        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-slate-200 hover:bg-porcelain disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent"
                                    >
                                        <ChevronLeft className="size-4" />
                                    </button>
                                    {Array.from(
                                        { length: pageCount },
                                        (_, i) => i + 1,
                                    ).map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            aria-current={
                                                n === currentPage
                                                    ? 'page'
                                                    : undefined
                                            }
                                            onClick={() => setPage(n)}
                                            className={cn(
                                                'grid size-8 cursor-pointer place-items-center rounded-lg text-sm',
                                                n === currentPage
                                                    ? 'bg-brand-deep text-white'
                                                    : 'border border-slate-200 hover:bg-porcelain',
                                            )}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        disabled={currentPage === pageCount}
                                        aria-label="Halaman berikutnya"
                                        onClick={() => setPage(currentPage + 1)}
                                        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-slate-200 hover:bg-porcelain disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent"
                                    >
                                        <ChevronRight className="size-4" />
                                    </button>
                                </nav>
                            )}
                        </Card>
                    )}
                </div>

                {/* Detail */}
                {selected === null ? (
                    <Card>
                        <EmptyState
                            icon={ClipboardCheck}
                            title="Tidak ada berkas yang dipilih"
                            description="Pilih pendaftar di antrean untuk mulai meninjau dokumen KTP dan selfie syar'i."
                        />
                    </Card>
                ) : (
                    <div className="space-y-5">
                        {/* Applicant header */}
                        <Card className="flex items-start gap-5 p-5">
                            <AvatarPlaceholder
                                size="xl"
                                tone={
                                    selected.gender === 'akhwat'
                                        ? 'sand'
                                        : 'mint'
                                }
                                className="rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                                <h2 className="font-display text-3xl font-semibold text-brand-deep">
                                    {selected.name}
                                </h2>
                                <AdminBadge
                                    tone="mint"
                                    icon={IdCard}
                                    className="mt-1.5 rounded-md"
                                >
                                    {selected.synthetic ? 'Identitas uji' : 'Pemohon'}{' '}
                                    {selected.gender ?? 'Belum tercatat'}
                                </AdminBadge>
                                <p className="mt-2 text-sm text-slate-600">
                                    {selected.synthetic ? 'Uji' : 'NIK'}: {selected.nik} • {selected.email} •{' '}
                                    {selected.phone}
                                </p>
                            </div>
                            <div className="w-52 shrink-0 rounded-xl border border-slate-200 bg-porcelain px-4 py-3">
                                <p className="text-[0.7rem] font-semibold tracking-[0.08em] text-slate-600 uppercase">
                                    Status Hubungan Wali
                                </p>
                                <p
                                    className={cn(
                                        'mt-1 flex items-center gap-1.5 font-semibold',
                                        selected.wali.verified
                                            ? 'text-brand-deep'
                                            : 'text-honor',
                                    )}
                                >
                                    <UsersRound className="size-4" />
                                    {selected.wali.verified
                                        ? 'Wali Terverifikasi'
                                        : 'Wali Belum Terverifikasi'}
                                </p>
                                <p className="text-sm text-slate-500">
                                    {selected.wali.name} (
                                    {selected.wali.relation})
                                </p>
                            </div>
                        </Card>

                        {selected.synthetic ? (
                            <Card className="p-5">
                                Simulasi tanpa KTP atau swafoto. Usia {selected.age} tahun.
                                Persetujuan hanya berlaku untuk pengujian.
                            </Card>
                        ) : (
                        <>
                        <div className="grid grid-cols-2 gap-5">
                            <Card className="p-5">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                        <IdCard className="size-5" />
                                        Dokumen KTP Asli
                                    </h3>
                                    <AdminBadge
                                        tone={
                                            selected.ktp.nikMatch ||
                                            (selected.ktp.ocr ?? 0) >= 85
                                                ? 'mint'
                                                : 'amber'
                                        }
                                        icon={CircleCheck}
                                    >
                                        OCR {selected.ktp.ocr ?? '–'}%{' '}
                                        {selected.ktp.nikMatch ||
                                        (selected.ktp.ocr ?? 0) >= 85
                                            ? 'Valid'
                                            : 'Perlu Cek'}
                                    </AdminBadge>
                                </div>
                                {selected.ktpImageUrl ? (
                                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                                        <img
                                            src={selected.ktpImageUrl}
                                            alt={`Dokumen KTP ${selected.name}`}
                                            className="h-44 w-full object-contain"
                                        />
                                    </div>
                                ) : (
                                    <ImagePlaceholder
                                        icon={IdCard}
                                        label="Foto KTP Asli"
                                        hint="Pratinjau dokumen akan tampil setelah terhubung storage"
                                        className="mt-4 h-44"
                                    />
                                )}
                                <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-porcelain p-4">
                                    <Row
                                        label="NIK Ekstraksi Dukcapil"
                                        value={`${selected.nik} (${selected.ktp.nikMatch ? 'Match' : 'Tidak Cocok'})`}
                                        strong
                                    />
                                    <Row
                                        label="Nama Sesuai KTP"
                                        value={selected.ktp.name}
                                        strong
                                    />
                                    <Row
                                        label="Tempat/Tgl Lahir"
                                        value={selected.ktp.birth}
                                    />
                                    <Row
                                        label="Status Perkawinan"
                                        value={selected.ktp.marital}
                                        strong
                                    />
                                </dl>
                            </Card>

                            <Card className="p-5">
                                <div className="flex items-center justify-between gap-3">
                                    <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                        <ScanFace className="size-5" />
                                        Selfie KTP & Kode Syar'i
                                    </h3>
                                    <AdminBadge tone="mint" icon={ScanFace}>
                                        Liveness{' '}
                                        {selected.selfie.liveness ?? '–'}%
                                    </AdminBadge>
                                </div>
                                {selected.selfieImageUrl ? (
                                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                                        <img
                                            src={selected.selfieImageUrl}
                                            alt={`Swafoto KYC ${selected.name}`}
                                            className="h-44 w-full object-contain"
                                        />
                                    </div>
                                ) : (
                                    <ImagePlaceholder
                                        icon={ScanFace}
                                        label="Selfie dengan KTP & kertas kode"
                                        hint="Pratinjau foto akan tampil setelah terhubung storage"
                                        className="mt-4 h-44"
                                    />
                                )}
                                <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-porcelain p-4">
                                    <Row
                                        label="Biometrik Wajah vs KTP"
                                        value={
                                            selected.selfie.similarity === null
                                                ? 'Belum dinilai'
                                                : selected.selfie.similarity >=
                                                    65
                                                  ? `${selected.selfie.similarity}% Kemiripan Sesuai`
                                                  : `${selected.selfie.similarity}% Perlu Cek`
                                        }
                                        strong
                                    />
                                    <Row
                                        label="Deteksi KTP di Swafoto"
                                        value={
                                            selected.selfie.ktpInSelfie === true
                                                ? 'Terdeteksi'
                                                : selected.selfie.ktpInSelfie ===
                                                    false
                                                  ? 'Tidak Terdeteksi (Perlu Cek)'
                                                  : 'Belum dinilai'
                                        }
                                        strong
                                    />
                                    <Row
                                        label="Tulisan Kertas Khusus"
                                        value={`"${selected.selfie.code}" (Valid)`}
                                    />
                                    <Row
                                        label="Kepatuhan Syar'i (Adab)"
                                        value={selected.selfie.aurat}
                                        strong
                                    />
                                    <Row
                                        label="Deteksi Manipulasi AI/Filter"
                                        value={selected.selfie.manipulation}
                                    />
                                </dl>
                            </Card>
                        </div>

                        {/* AI & System Pre-Screening Notes */}
                        {selected.autoCheckNotes &&
                            selected.autoCheckNotes.length > 0 && (
                                <Card
                                    className={cn(
                                        'p-5',
                                        selected.priority
                                            ? 'border-amber-200 bg-amber-50/50'
                                            : 'border-brand/20 bg-mint/30',
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                            <ShieldCheck className="size-5" />
                                            Hasil Pre-Screening AI & Sistem
                                        </h3>
                                        <AdminBadge
                                            tone={
                                                selected.priority
                                                    ? 'amber'
                                                    : 'mint'
                                            }
                                            icon={
                                                selected.priority
                                                    ? Zap
                                                    : CircleCheck
                                            }
                                        >
                                            {selected.priority
                                                ? 'Perlu Tinjauan Moderator'
                                                : 'Catatan Sistem'}
                                        </AdminBadge>
                                    </div>
                                    <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                                        {selected.autoCheckNotes.map(
                                            (note, idx) => (
                                                <li
                                                    key={`${selected.id}-auto-note-${idx}`}
                                                    className="flex items-start gap-2"
                                                >
                                                    <span
                                                        className={cn(
                                                            'mt-1.5 size-1.5 shrink-0 rounded-full',
                                                            selected.priority
                                                                ? 'bg-amber-600'
                                                                : 'bg-brand-deep',
                                                        )}
                                                    />
                                                    <span>{note}</span>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                </Card>
                            )}
                        </>
                        )}

                        {/* Checklist */}
                        <Card className="p-5">
                            <div className="flex items-center justify-between gap-3">
                                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                    <ClipboardCheck className="size-5" />
                                    Checklist Kepatuhan & Syarat Syar'i
                                    Moderator
                                </h3>
                                <AdminBadge
                                    tone={allPassed ? 'mint' : 'amber'}
                                    className="px-3 py-1"
                                >
                                    {passed} / {selected.checklist.length}{' '}
                                    Kriteria Terpenuhi
                                </AdminBadge>
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-3">
                                {selected.checklist.map((item) => (
                                    <label
                                        key={item.key}
                                        className={cn(
                                            'flex gap-3 rounded-xl border p-4',
                                            inQueue
                                                ? 'cursor-pointer'
                                                : 'cursor-default opacity-80',
                                            selectedChecks[item.key]
                                                ? 'border-brand/25 bg-mint/40'
                                                : 'border-slate-200 bg-porcelain',
                                        )}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={!!selectedChecks[item.key]}
                                            disabled={!inQueue || !canDecide}
                                            onChange={(e) =>
                                                setChecks((all) => ({
                                                    ...all,
                                                    [selected.id]: {
                                                        ...selectedChecks,
                                                        [item.key]:
                                                            e.target.checked,
                                                    },
                                                }))
                                            }
                                            className="mt-0.5 size-5 shrink-0 accent-brand-deep"
                                        />
                                        <span>
                                            <span className="block text-sm font-semibold text-slate-800">
                                                {item.label}
                                            </span>
                                            <span className="mt-0.5 block text-xs text-slate-500">
                                                {item.description}
                                            </span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </Card>

                        {/* Decision */}
                        {inQueue ? (
                            <Card className="flex items-center gap-6 p-5">
                                <Gavel className="size-6 shrink-0 text-slate-600" />
                                <p className="flex-1 text-sm text-slate-600">
                                    Keputusan Moderator akan diteruskan via
                                    Notifikasi WhatsApp & Email resmi pengguna.
                                    {!canDecide && (
                                        <span className="mt-1 block font-medium text-honor">
                                            Peran Anda hanya dapat melihat
                                            berkas, tidak dapat memutuskan.
                                        </span>
                                    )}
                                    {canDecide && !allPassed && (
                                        <span className="mt-1 block font-medium text-honor">
                                            Centang keempat kriteria untuk dapat
                                            menyetujui berkas.
                                        </span>
                                    )}
                                </p>
                                <div className="flex flex-col items-end gap-2">
                                    <AdminButton
                                        variant="danger-soft"
                                        icon={CircleX}
                                        disabled={!canDecide || busy}
                                        onClick={() =>
                                            decide(selected, 'reject')
                                        }
                                    >
                                        Tolak Verifikasi
                                    </AdminButton>
                                    <AdminButton
                                        variant="sand"
                                        icon={FileUp}
                                        disabled={!canDecide || busy}
                                        onClick={() =>
                                            decide(selected, 'reupload')
                                        }
                                    >
                                        Minta Unggah Ulang Dokumen
                                    </AdminButton>
                                    <AdminButton
                                        variant="primary"
                                        icon={CircleCheck}
                                        disabled={
                                            !canDecide || busy || !allPassed
                                        }
                                        onClick={() =>
                                            decide(selected, 'approve')
                                        }
                                    >
                                        Setujui & Terbitkan Badge KYC
                                    </AdminButton>
                                </div>
                            </Card>
                        ) : (
                            <Card className="flex items-center gap-3 border-brand/20 bg-mint/40 p-5 text-brand-deep">
                                <CircleCheck className="size-5" />
                                <p className="text-sm font-medium">
                                    Berkas ini sudah disetujui dan badge KYC
                                    telah diterbitkan.
                                </p>
                            </Card>
                        )}

                        {/* Audit + notes */}
                        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
                            <Card className="p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                        <History className="size-5" />
                                        Riwayat Log Audit Sistem
                                    </h3>
                                    <span className="text-xs text-slate-500">
                                        UID: {selected.id}
                                    </span>
                                </div>
                                <ol className="mt-4 space-y-3">
                                    {selected.audit.map((entry) => (
                                        <li
                                            key={entry.time + entry.title}
                                            className="grid grid-cols-[72px_minmax(0,1fr)] gap-3"
                                        >
                                            <span className="text-sm text-slate-600">
                                                {entry.time}
                                            </span>
                                            <span>
                                                <span className="block text-sm font-semibold text-brand-deep">
                                                    {entry.title}
                                                </span>
                                                <span className="block text-xs text-slate-500">
                                                    {entry.detail}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </Card>

                            <Card className="flex flex-col p-5">
                                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-brand-deep">
                                    <NotebookPen className="size-5" />
                                    Catatan Khusus Moderator
                                </h3>
                                <label className="mt-4 flex-1">
                                    <span className="sr-only">
                                        Catatan khusus
                                    </span>
                                    <textarea
                                        value={noteDraft}
                                        onChange={(e) =>
                                            setNotes((n) => ({
                                                ...n,
                                                [selected.id]: e.target.value,
                                            }))
                                        }
                                        placeholder="Tuliskan catatan internal rahasia untuk dewan asatizah / tim verifikasi lain…"
                                        className="h-28 w-full resize-none rounded-xl border border-slate-200 bg-porcelain p-3 text-sm placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-mint focus:outline-none"
                                    />
                                </label>
                                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                    <p className="text-xs text-slate-500">
                                        Catatan tersimpan pada berkas & log
                                        audit
                                    </p>
                                    <AdminButton
                                        variant="secondary"
                                        disabled={
                                            !noteDraft.trim() ||
                                            noteDraft === (selected.note ?? '')
                                        }
                                        onClick={() => saveNote(selected)}
                                    >
                                        Simpan Catatan
                                    </AdminButton>
                                </div>
                            </Card>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
