import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    Check,
    ChevronDown,
    LockKeyhole,
    RotateCcw,
    Search,
    ShieldCheck,
    SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CandidateCard } from '@/components/directory/candidate-card';
import { OnboardingFallback } from '@/components/onboarding-fallback';
import type { OnboardingPrompt } from '@/components/onboarding-fallback';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { index } from '@/routes/directory';
import { show as showInterest } from '@/routes/pengajuan';
import { index as taarufStatus } from '@/routes/taaruf';
import type { DirectoryFilters, DirectoryResult } from '@/types/directory';

const gridClass = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';
const title = "Direktori Ta'aruf";
const emptyFilters: DirectoryFilters = {
    q: '',
    education: [],
    maritalStatus: [],
};

const processLabel = {
    pending: 'Menunggu jawaban calon',
    'awaiting-approval': 'Menunggu persetujuan wali',
    paused: 'Ta’aruf dijeda',
    active: 'Ta’aruf aktif',
};

export default function DirectoryIndex({
    directory,
    onboarding,
}: {
    directory: DirectoryResult;
    onboarding?: OnboardingPrompt | null;
}) {
    const [visitState, setVisitState] = useState<'idle' | 'loading' | 'error'>(
        'idle',
    );
    const [filterOpen, setFilterOpen] = useState(false);
    const filterRef = useRef<HTMLDivElement | null>(null);
    const locked = directory.state === 'locked';
    const available = directory.state === 'available';
    const filters = available ? directory.filters : emptyFilters;
    const options = available ? directory.educationOptions : [];
    const maritalOptions = available ? directory.maritalStatusOptions : [];
    const [draftEducation, setDraftEducation] = useState<string[]>(
        filters.education,
    );
    const [draftMarital, setDraftMarital] = useState<string[]>(
        filters.maritalStatus,
    );
    const activeFilterCount =
        filters.education.length + filters.maritalStatus.length;
    const hasActiveFilters = filters.q !== '' || activeFilterCount > 0;
    const busy = visitState === 'loading';

    useEffect(() => {
        if (!filterOpen) {
            return;
        }

        const onClickOutside = (event: MouseEvent) => {
            if (
                filterRef.current &&
                !filterRef.current.contains(event.target as Node)
            ) {
                setFilterOpen(false);
            }
        };

        document.addEventListener('mousedown', onClickOutside);

        return () => document.removeEventListener('mousedown', onClickOutside);
    }, [filterOpen]);

    function toggleFilterDropdown() {
        setFilterOpen((prev) => {
            if (!prev) {
                setDraftEducation(filters.education);
                setDraftMarital(filters.maritalStatus);
            }

            return !prev;
        });
    }

    function visit(nextFilters: DirectoryFilters = filters, cursor?: string) {
        router.get(
            index().url,
            {
                ...(nextFilters.q ? { q: nextFilters.q } : {}),
                ...(nextFilters.education.length > 0
                    ? { education: nextFilters.education }
                    : {}),
                ...(nextFilters.maritalStatus.length > 0
                    ? { maritalStatus: nextFilters.maritalStatus }
                    : {}),
                ...(cursor ? { cursor } : {}),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setVisitState('loading'),
                onSuccess: () => setVisitState('idle'),
                onCancel: () => setVisitState('idle'),
                onError: () => setVisitState('error'),
                onHttpException: () => {
                    setVisitState('error');
                    return false;
                },
                onNetworkError: () => {
                    setVisitState('error');
                    return false;
                },
            },
        );
    }

    return (
        <>
            <Head title={title} />
            <div className="mx-auto w-full max-w-7xl">
                <PageHeader
                    eyebrow="Direktori"
                    title={
                        locked
                            ? 'Fokus pada satu ikhtiar.'
                            : 'Temukan teman seikhtiar'
                    }
                    subtitle={
                        locked
                            ? 'Direktori dikunci sementara.'
                            : 'Kenali calon ta’aruf melalui biodata yang diizinkan untuk Anda.'
                    }
                />

                {locked ? (
                    <div className="grid items-start gap-6 lg:grid-cols-3">
                        <section
                            className="min-w-0 lg:col-span-2"
                            aria-label="Status proses aktif"
                        >
                            <Card className="rounded-2xl border-border bg-card shadow-none">
                                <CardContent className="space-y-5">
                                    <p className="text-xs font-semibold text-primary uppercase">
                                        Proses saat ini · Tahap{' '}
                                        {directory.process.stage}
                                    </p>
                                    <h2 className="font-serif text-2xl font-semibold text-foreground">
                                        {processLabel[directory.process.status]}
                                    </h2>
                                    <Button
                                        asChild
                                        className="w-full justify-between bg-[#125B44] text-white hover:bg-[#0F4C39] sm:w-auto sm:gap-3"
                                    >
                                        <Link
                                            href={
                                                directory.process.stage === 1
                                                    ? showInterest(
                                                          directory.process.id,
                                                      ).url
                                                    : taarufStatus().url
                                            }
                                        >
                                            {directory.process.stage === 1
                                                ? 'Lihat pengajuan'
                                                : 'Lanjutkan ta’aruf'}
                                            <ArrowRight aria-hidden="true" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        </section>
                        <aside
                            className="space-y-3"
                            aria-label="Privasi ta’aruf"
                        >
                            <InfoCard
                                icon={LockKeyhole}
                                title="Anda memiliki proses ta’aruf"
                                description="Selesaikan proses saat ini sebelum memilih atau menerima calon lain."
                            />
                            <p className="text-sm text-muted-foreground">
                                Akses dapat terbuka kembali setelah proses
                                berakhir, selama akun Anda tetap memenuhi
                                syarat.
                            </p>
                        </aside>
                    </div>
                ) : (
                    <section
                        className="min-w-0 space-y-5"
                        aria-label="Katalog kandidat"
                        aria-busy={busy}
                    >
                        {available && (
                            <>
                                <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-secondary/50 px-4 py-3 text-sm text-foreground">
                                    <ShieldCheck
                                        aria-hidden="true"
                                        className="mt-0.5 size-4 shrink-0 text-primary"
                                    />
                                    <p className="text-muted-foreground">
                                        <span className="font-semibold text-foreground">
                                            Satu pengajuan aktif, satu niat
                                            terjaga.
                                        </span>{' '}
                                        Foto tetap terlindungi; hanya biodata
                                        katalog yang diizinkan yang ditampilkan.
                                    </p>
                                </div>

                                <form
                                    key={`${available}:${filters.q}:${filters.education.join(',')}:${filters.maritalStatus.join(',')}`}
                                    role="search"
                                    aria-label="Cari kandidat"
                                    className="rounded-2xl border border-border bg-card p-3.5"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        const data = new FormData(
                                            event.currentTarget,
                                        );
                                        const keyword = data.get('q');
                                        visit({
                                            q:
                                                typeof keyword === 'string'
                                                    ? keyword.trim()
                                                    : '',
                                            education: filters.education,
                                            maritalStatus:
                                                filters.maritalStatus,
                                        });
                                    }}
                                >
                                    <fieldset
                                        disabled={busy}
                                        className="flex min-w-0 flex-wrap items-center gap-2 disabled:opacity-60"
                                    >
                                        <div className="relative min-w-52 flex-1">
                                            <label
                                                htmlFor="directory-q"
                                                className="sr-only"
                                            >
                                                Domisili atau profesi
                                            </label>
                                            <Search
                                                aria-hidden="true"
                                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                                            />
                                            <Input
                                                id="directory-q"
                                                name="q"
                                                type="search"
                                                defaultValue={filters.q}
                                                maxLength={80}
                                                placeholder="Cari domisili atau profesi…"
                                                className="h-10 rounded-xl border-input bg-background/60 pl-10"
                                            />
                                        </div>

                                        <div
                                            ref={filterRef}
                                            className="relative"
                                        >
                                            <button
                                                type="button"
                                                aria-expanded={filterOpen}
                                                onClick={toggleFilterDropdown}
                                                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                                                    activeFilterCount > 0 ||
                                                    filterOpen
                                                        ? 'border-primary/50 bg-secondary text-primary'
                                                        : 'border-input bg-background/60 text-foreground hover:bg-accent'
                                                }`}
                                            >
                                                <SlidersHorizontal
                                                    aria-hidden="true"
                                                    className="size-4"
                                                />
                                                <span>Filter</span>
                                                {activeFilterCount > 0 && (
                                                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#125B44] px-1.5 text-[11px] font-semibold text-white">
                                                        {activeFilterCount}
                                                    </span>
                                                )}
                                                <ChevronDown
                                                    aria-hidden="true"
                                                    className={`size-4 text-muted-foreground transition-transform ${
                                                        filterOpen
                                                            ? 'rotate-180'
                                                            : ''
                                                    }`}
                                                />
                                            </button>

                                            {filterOpen && (
                                                <div className="absolute left-0 z-40 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-popover shadow-lg sm:right-0 sm:left-auto sm:w-80">
                                                    <div className="max-h-80 space-y-4 overflow-y-auto p-4">
                                                        {options.length > 0 && (
                                                            <div>
                                                                <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                                                    Pendidikan
                                                                    Terakhir
                                                                </p>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {options.map(
                                                                        (
                                                                            option,
                                                                        ) => {
                                                                            const active =
                                                                                draftEducation.includes(
                                                                                    option,
                                                                                );

                                                                            return (
                                                                                <button
                                                                                    key={
                                                                                        option
                                                                                    }
                                                                                    type="button"
                                                                                    aria-pressed={
                                                                                        active
                                                                                    }
                                                                                    onClick={() =>
                                                                                        setDraftEducation(
                                                                                            (
                                                                                                prev,
                                                                                            ) =>
                                                                                                active
                                                                                                    ? prev.filter(
                                                                                                          (
                                                                                                              item,
                                                                                                          ) =>
                                                                                                              item !==
                                                                                                              option,
                                                                                                      )
                                                                                                    : [
                                                                                                          ...prev,
                                                                                                          option,
                                                                                                      ],
                                                                                        )
                                                                                    }
                                                                                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                                                                        active
                                                                                            ? 'border-[#125B44] bg-[#125B44] text-white'
                                                                                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                                                                    }`}
                                                                                >
                                                                                    {active && (
                                                                                        <Check
                                                                                            aria-hidden="true"
                                                                                            className="size-3"
                                                                                        />
                                                                                    )}
                                                                                    {
                                                                                        option
                                                                                    }
                                                                                </button>
                                                                            );
                                                                        },
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {maritalOptions.length >
                                                            0 && (
                                                            <div className="border-t border-border pt-3.5">
                                                                <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                                                    Status
                                                                    Perkawinan
                                                                </p>
                                                                <div className="flex flex-wrap gap-1.5">
                                                                    {maritalOptions.map(
                                                                        (
                                                                            option,
                                                                        ) => {
                                                                            const active =
                                                                                draftMarital.includes(
                                                                                    option,
                                                                                );

                                                                            return (
                                                                                <button
                                                                                    key={
                                                                                        option
                                                                                    }
                                                                                    type="button"
                                                                                    aria-pressed={
                                                                                        active
                                                                                    }
                                                                                    onClick={() =>
                                                                                        setDraftMarital(
                                                                                            (
                                                                                                prev,
                                                                                            ) =>
                                                                                                active
                                                                                                    ? prev.filter(
                                                                                                          (
                                                                                                              item,
                                                                                                          ) =>
                                                                                                              item !==
                                                                                                              option,
                                                                                                      )
                                                                                                    : [
                                                                                                          ...prev,
                                                                                                          option,
                                                                                                      ],
                                                                                        )
                                                                                    }
                                                                                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                                                                        active
                                                                                            ? 'border-[#125B44] bg-[#125B44] text-white'
                                                                                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                                                                    }`}
                                                                                >
                                                                                    {active && (
                                                                                        <Check
                                                                                            aria-hidden="true"
                                                                                            className="size-3"
                                                                                        />
                                                                                    )}
                                                                                    {
                                                                                        option
                                                                                    }
                                                                                </button>
                                                                            );
                                                                        },
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDraftEducation(
                                                                    [],
                                                                );
                                                                setDraftMarital(
                                                                    [],
                                                                );
                                                            }}
                                                            className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
                                                        >
                                                            Kosongkan
                                                        </button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            onClick={() => {
                                                                setFilterOpen(
                                                                    false,
                                                                );
                                                                visit({
                                                                    q: filters.q,
                                                                    education:
                                                                        draftEducation,
                                                                    maritalStatus:
                                                                        draftMarital,
                                                                });
                                                            }}
                                                            className="h-8 rounded-lg bg-[#125B44] px-3.5 text-xs text-white hover:bg-[#0F4C39]"
                                                        >
                                                            Terapkan
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <Button
                                            type="submit"
                                            className="h-10 shrink-0 rounded-xl bg-[#125B44] px-5 text-white hover:bg-[#0F4C39]"
                                        >
                                            Cari
                                        </Button>
                                        {hasActiveFilters && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() =>
                                                    visit(emptyFilters)
                                                }
                                                className="h-10 shrink-0 gap-1.5 rounded-xl text-muted-foreground"
                                            >
                                                <RotateCcw
                                                    aria-hidden="true"
                                                    className="size-3.5"
                                                />
                                                Reset
                                            </Button>
                                        )}
                                    </fieldset>
                                </form>
                            </>
                        )}

                        {busy ? (
                            <div
                                role="status"
                                aria-label="Memuat direktori"
                                className={gridClass}
                            >
                                <Skeleton
                                    aria-hidden="true"
                                    className="h-52 rounded-2xl"
                                />
                                <Skeleton
                                    aria-hidden="true"
                                    className="h-52 rounded-2xl"
                                />
                                <Skeleton
                                    aria-hidden="true"
                                    className="h-52 rounded-2xl"
                                />
                            </div>
                        ) : visitState === 'error' ? (
                            <Alert variant="destructive">
                                <AlertCircle aria-hidden="true" />
                                <AlertTitle>Direktori gagal dimuat</AlertTitle>
                                <AlertDescription className="mt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => visit()}
                                    >
                                        Coba lagi
                                    </Button>
                                </AlertDescription>
                            </Alert>
                        ) : directory.state === 'setup' ? (
                            <OnboardingFallback
                                prompt={onboarding}
                                purpose="untuk melihat kandidat."
                            />
                        ) : !available ? (
                            <Card className="rounded-2xl border-border bg-card shadow-none">
                                <CardContent className="flex flex-col items-start gap-3 py-6">
                                    <div className="flex items-center gap-2 text-foreground">
                                        <LockKeyhole
                                            aria-hidden="true"
                                            className="size-4 text-primary"
                                        />
                                        <h2 className="text-sm font-semibold">
                                            Direktori belum tersedia
                                        </h2>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        Data kandidat tidak dapat ditampilkan
                                        sampai aturan privasi dan kelayakan
                                        tersedia.
                                    </p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => visit()}
                                    >
                                        Muat ulang
                                    </Button>
                                </CardContent>
                            </Card>
                        ) : (
                            <>
                                {directory.candidates.length === 0 ? (
                                    <Card className="rounded-2xl border-border bg-card shadow-none">
                                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                                            <Search
                                                aria-hidden="true"
                                                className="size-8 text-muted-foreground/60"
                                            />
                                            <p className="text-sm text-muted-foreground">
                                                Belum ada kandidat yang cocok
                                                dan dapat ditampilkan untuk
                                                Anda.
                                            </p>
                                            {hasActiveFilters && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() =>
                                                        visit(emptyFilters)
                                                    }
                                                >
                                                    Reset filter
                                                </Button>
                                            )}
                                        </CardContent>
                                    </Card>
                                ) : (
                                    <ul
                                        className={gridClass}
                                        aria-label="Daftar kandidat"
                                    >
                                        {directory.candidates.map(
                                            (candidate) => (
                                                <li
                                                    key={candidate.id}
                                                    className="min-w-0"
                                                >
                                                    <CandidateCard
                                                        candidate={candidate}
                                                    />
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                )}
                                {(!directory.isFirstPage || directory.next) && (
                                    <nav
                                        className="flex flex-wrap justify-end gap-2 pt-2"
                                        aria-label="Halaman kandidat"
                                    >
                                        {!directory.isFirstPage && (
                                            <Button
                                                variant="outline"
                                                onClick={() => visit(filters)}
                                            >
                                                Halaman awal
                                            </Button>
                                        )}
                                        {directory.next && (
                                            <Button
                                                variant="outline"
                                                onClick={() =>
                                                    visit(
                                                        filters,
                                                        directory.next ??
                                                            undefined,
                                                    )
                                                }
                                            >
                                                Selanjutnya{' '}
                                                <ArrowRight aria-hidden="true" />
                                            </Button>
                                        )}
                                    </nav>
                                )}
                            </>
                        )}
                    </section>
                )}
            </div>
        </>
    );
}
