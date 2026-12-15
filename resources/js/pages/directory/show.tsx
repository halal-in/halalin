import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { SitrPlaceholder } from '@/components/directory/candidate-card';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { index } from '@/routes/directory';
import type { DirectoryCandidate } from '@/types/directory';

export default function CandidateProfile({
    candidate,
}: {
    candidate: DirectoryCandidate;
}) {
    const details = [
        ['Pendidikan', candidate.education],
        ['Pekerjaan', candidate.occupation],
        ['Domisili', candidate.city],
        ['Perkiraan waktu menikah', candidate.timeline],
        ['Kesiapan menikah', candidate.readiness],
    ].filter(([, value]) => value);

    return (
        <>
            <Head title="Profil calon" />
            <div className="mx-auto w-full max-w-7xl">
                <Link
                    href={index().url}
                    className="mb-5 inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-[#125B44] hover:underline focus-visible:outline-2"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" /> Kembali
                    ke direktori
                </Link>
                <PageHeader
                    eyebrow="Profil calon"
                    title="Profil calon"
                    subtitle="Mengenal calon melalui biodata yang diizinkan."
                />
                <div className="grid items-start gap-6 lg:grid-cols-3">
                    <aside className="min-w-0 space-y-5">
                        <Card className="rounded-2xl border-[#DEE6DD] bg-white shadow-none">
                            <CardContent className="space-y-4">
                                <SitrPlaceholder compact />
                                <div className="space-y-1 wrap-break-word">
                                    <h2 className="font-serif text-2xl font-semibold text-[#1E322B]">
                                        {candidate.displayName}
                                    </h2>
                                    {candidate.occupation && (
                                        <p className="text-sm text-muted-foreground">
                                            {candidate.occupation}
                                        </p>
                                    )}
                                    {candidate.city && (
                                        <p className="text-sm text-muted-foreground">
                                            {candidate.city}
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                        <InfoCard
                            icon={ShieldCheck}
                            title="Privasi terlindungi"
                            description="Foto dan informasi pribadi calon tidak ditampilkan di direktori."
                        />
                        <div className="space-y-2">
                            <Button
                                disabled
                                aria-describedby="directory-selection-status"
                                className="h-12 w-full bg-[#125B44] text-white"
                            >
                                Ajukan ta’aruf
                            </Button>
                            <p
                                id="directory-selection-status"
                                className="text-sm text-muted-foreground"
                            >
                                Konfirmasi pengajuan belum tersedia.
                            </p>
                        </div>
                    </aside>
                    <section
                        aria-label="Biodata calon"
                        className="min-w-0 space-y-5 lg:col-span-2"
                    >
                        <Card className="rounded-2xl border-[#DEE6DD] bg-white shadow-none">
                            <CardContent className="space-y-5">
                                <h2 className="font-semibold text-[#1E322B]">
                                    Mengenal calon
                                </h2>
                                {details.length ? (
                                    <dl className="space-y-4">
                                        {details.map(([label, value]) => (
                                            <div
                                                key={label}
                                                className="grid gap-1 text-sm sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-5"
                                            >
                                                <dt className="text-muted-foreground">
                                                    {label}
                                                </dt>
                                                <dd className="wrap-break-word whitespace-pre-line text-[#1E322B]">
                                                    {value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Tidak ada biodata tambahan yang
                                        ditampilkan.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                        {candidate.summary && (
                            <Card className="rounded-2xl border-[#DEE6DD] bg-[#E7EFE7] shadow-none">
                                <CardContent className="space-y-2">
                                    <h2 className="text-sm font-semibold text-[#125B44]">
                                        Tentang calon
                                    </h2>
                                    <p className="text-sm wrap-break-word whitespace-pre-line text-[#1E322B]">
                                        {candidate.summary}
                                    </p>
                                </CardContent>
                            </Card>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
