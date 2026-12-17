import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    LockKeyhole,
    Search,
    ShieldCheck,
    SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import { CandidateCard } from '@/components/directory/candidate-card';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { edit as editCv } from '@/routes/cv';
import { index } from '@/routes/directory';
import { edit as editProfile } from '@/routes/profile';
import { show as showInterest } from '@/routes/pengajuan';
import { index as taarufStatus } from '@/routes/taaruf';
import type { DirectoryFilters, DirectoryResult } from '@/types/directory';

const gridClass = 'grid gap-5 sm:grid-cols-2';
const title = "Direktori Ta'aruf";
const emptyFilters: DirectoryFilters = { q: '', education: '' };

const processLabel = {
    pending: 'Menunggu jawaban calon',
    'awaiting-approval': 'Menunggu persetujuan wali',
    paused: 'Ta’aruf dijeda',
    active: 'Ta’aruf aktif',
};

export default function DirectoryIndex({
    directory,
}: {
    directory: DirectoryResult;
}) {
    const [visitState, setVisitState] = useState<'idle' | 'loading' | 'error'>(
        'idle',
    );
    const locked = directory.state === 'locked';
    const available = directory.state === 'available';
    const filters = available ? directory.filters : emptyFilters;
    const options = available ? directory.educationOptions : [];
    const busy = visitState === 'loading';

    function visit(nextFilters: DirectoryFilters = filters, cursor?: string) {
        router.get(
            index().url,
            {
                ...(nextFilters.q ? { q: nextFilters.q } : {}),
                ...(nextFilters.education
                    ? { education: nextFilters.education }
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
                <div className="grid items-start gap-6 lg:grid-cols-3">
                    <section
                        className="min-w-0 space-y-6 lg:col-span-2"
                        aria-label="Katalog kandidat"
                        aria-busy={busy}
                    >
                        <form
                            key={`${available}:${filters.q}:${filters.education}`}
                            role="search"
                            aria-label="Cari kandidat"
                            className="rounded-2xl border border-[#DEE6DD] bg-white p-4"
                            onSubmit={(event) => {
                                event.preventDefault();
                                const data = new FormData(event.currentTarget);
                                const keyword = data.get('q');
                                const education = data.get('education');
                                visit({
                                    q:
                                        typeof keyword === 'string'
                                            ? keyword
                                            : '',
                                    education:
                                        typeof education === 'string'
                                            ? education
                                            : '',
                                });
                            }}
                            onReset={(event) => {
                                event.preventDefault();
                                const form = event.currentTarget;
                                const keyword = form.elements.namedItem(
                                    'q',
                                ) as HTMLInputElement;
                                const education = form.elements.namedItem(
                                    'education',
                                ) as HTMLSelectElement;
                                keyword.value = '';
                                education.value = '';
                                visit(emptyFilters);
                            }}
                        >
                            <fieldset
                                disabled={!available || busy}
                                className="flex min-w-0 flex-wrap items-end gap-3 disabled:opacity-60"
                            >
                                <div className="min-w-40 flex-1">
                                    <label
                                        htmlFor="directory-q"
                                        className="sr-only"
                                    >
                                        Domisili atau profesi
                                    </label>
                                    <div className="relative">
                                        <Search
                                            aria-hidden="true"
                                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                        />
                                        <Input
                                            id="directory-q"
                                            name="q"
                                            type="search"
                                            defaultValue={filters.q}
                                            maxLength={80}
                                            placeholder="Cari domisili atau profesi"
                                            className="h-10 pl-9"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label
                                        htmlFor="directory-education"
                                        className="mb-1 flex items-center gap-1 text-xs font-medium"
                                    >
                                        <SlidersHorizontal
                                            aria-hidden="true"
                                            className="size-3"
                                        />{' '}
                                        Pendidikan
                                    </label>
                                    <select
                                        id="directory-education"
                                        name="education"
                                        defaultValue={filters.education}
                                        className="h-10 max-w-full rounded-md border border-input bg-white px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        <option value="">
                                            Semua pendidikan
                                        </option>
                                        {options.map((option) => (
                                            <option value={option} key={option}>
                                                {option}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <Button
                                    type="submit"
                                    className="h-10 bg-[#125B44] text-white hover:bg-[#0F4C39]"
                                >
                                    Cari
                                </Button>
                                <Button
                                    type="reset"
                                    variant="ghost"
                                    className="h-10"
                                >
                                    Reset
                                </Button>
                            </fieldset>
                        </form>

                        {locked ? (
                            <Card className="rounded-2xl border-[#DEE6DD] bg-white shadow-none">
                                <CardContent className="space-y-5">
                                    <p className="text-xs font-semibold text-[#125B44] uppercase">
                                        Proses saat ini · Tahap{' '}
                                        {directory.process.stage}
                                    </p>
                                    <h2 className="font-serif text-2xl font-semibold text-[#1E322B]">
                                        {processLabel[directory.process.status]}
                                    </h2>
                                    <Button
                                        asChild
                                        className="w-full justify-between bg-[#125B44] text-white hover:bg-[#0F4C39]"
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
                        ) : busy ? (
                            <div
                                role="status"
                                aria-label="Memuat direktori"
                                className={gridClass}
                            >
                                <Skeleton
                                    aria-hidden="true"
                                    className="h-60 rounded-2xl"
                                />
                                <Skeleton
                                    aria-hidden="true"
                                    className="h-60 rounded-2xl"
                                />
                            </div>
                        ) : visitState === 'error' ? (
                            <Alert variant="destructive">
                                <AlertCircle aria-hidden="true" />
                                <AlertTitle>Direktori gagal dimuat</AlertTitle>
                                <AlertDescription>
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
                            <Alert>
                                <LockKeyhole aria-hidden="true" />
                                <AlertTitle>Siapkan akses direktori uji</AlertTitle>
                                <AlertDescription>
                                    Lengkapi profil dan ajukan verifikasi identitas uji.
                                    Setelah moderator menyetujui, terbitkan CV melalui
                                    menu Atur visibilitas CV.
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        <Button asChild variant="outline">
                                            <Link href={editProfile()}>Buka profil</Link>
                                        </Button>
                                        <Button asChild>
                                            <Link href={editCv()}>Buka editor CV</Link>
                                        </Button>
                                    </div>
                                </AlertDescription>
                            </Alert>
                        ) : !available ? (
                            <Alert className="bg-black text-white gap-3 pb-4 flex flex-col items-start">
                                <div className="flex gap-2 items-center">
                                    <LockKeyhole aria-hidden="true" className="h-4 w-4" />
                                    <AlertTitle className="text-white/80 font-bold">
                                        Direktori belum tersedia
                                    </AlertTitle>
                                </div>
                                
                                <AlertDescription>
                                    Data kandidat tidak dapat ditampilkan sampai
                                    aturan privasi dan kelayakan tersedia.
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => visit()}
                                    >
                                        Muat ulang
                                    </Button>
                                </AlertDescription>
                            </Alert>
                        ) : (
                            <>
                                {directory.candidates.length === 0 ? (
                                    <Card className="rounded-2xl bg-white shadow-none">
                                        <CardContent className="text-center text-sm text-muted-foreground">
                                            Belum ada kandidat yang cocok dan
                                            dapat ditampilkan untuk Anda.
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
                                        className="flex flex-wrap justify-end gap-2"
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
                    <aside className="space-y-4" aria-label="Privasi ta’aruf">
                        <InfoCard
                            icon={locked ? LockKeyhole : ShieldCheck}
                            title={
                                locked
                                    ? 'Anda memiliki proses ta’aruf'
                                    : 'Satu pengajuan aktif, satu niat terjaga.'
                            }
                            description={
                                locked
                                    ? 'Selesaikan proses saat ini sebelum memilih atau menerima calon lain.'
                                    : 'Foto tetap terlindungi. Anda hanya dapat melihat informasi calon yang diizinkan untuk katalog.'
                            }
                        />
                        {locked && (
                            <p className="text-sm text-muted-foreground">
                                Akses dapat terbuka kembali setelah proses
                                berakhir, selama akun Anda tetap memenuhi
                                syarat.
                            </p>
                        )}
                    </aside>
                </div>
            </div>
        </>
    );
}
