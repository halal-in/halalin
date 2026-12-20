import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    BadgeCheck,
    Briefcase,
    Calendar,
    FileCheck2,
    GraduationCap,
    HeartHandshake,
    MapPin,
    Send,
    ShieldCheck,
} from 'lucide-react';
import { SitrPlaceholder } from '@/components/directory/candidate-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { index } from '@/routes/directory';
import { create } from '@/routes/pengajuan';
import type { DirectoryCandidate } from '@/types/directory';

const taarufSteps = [
    {
        step: '1',
        title: 'Persetujuan Awal',
        description:
            'Calon penerima meninjau pengajuan Anda beserta persetujuan wali.',
    },
    {
        step: '2',
        title: 'Diskusi Wali',
        description:
            'Wali pendamping kedua pihak terlibat memberikan arahan sebelum komunikasi dimulai.',
    },
    {
        step: '3',
        title: 'Ta’aruf Terarah',
        description:
            'Ruang obrolan aman terbuka dengan pendampingan wali untuk saling mengenal.',
    },
    {
        step: '4',
        title: 'Persetujuan Khithbah',
        description:
            'Finalisasi kesepakatan menuju khithbah apabila kedua keluarga sepakat.',
    },
] as const;

export default function CandidateProfile({
    candidate,
}: {
    candidate: DirectoryCandidate;
}) {
    const details = [
        {
            label: 'Pendidikan',
            value: candidate.education,
            icon: GraduationCap,
        },
        { label: 'Pekerjaan', value: candidate.occupation, icon: Briefcase },
        { label: 'Domisili', value: candidate.city, icon: MapPin },
        {
            label: 'Target menikah',
            value: candidate.timeline,
            icon: Calendar,
        },
        {
            label: 'Kesiapan',
            value: candidate.readiness,
            icon: HeartHandshake,
        },
    ].filter(
        (
            item,
        ): item is {
            label: string;
            value: string;
            icon: typeof GraduationCap;
        } => Boolean(item.value),
    );

    const quickSummary = [candidate.occupation, candidate.city]
        .filter(Boolean)
        .join(' · ');

    return (
        <>
            <Head title={`Profil ${candidate.displayName}`} />
            <div className="mx-auto w-full max-w-7xl">
                <Link
                    href={index().url}
                    className="mb-5 inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-2"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" /> Kembali
                    ke direktori
                </Link>
                <PageHeader
                    eyebrow="Direktori Ta'aruf"
                    title={candidate.displayName}
                    subtitle={
                        quickSummary ||
                        'Mengenal calon melalui biodata yang diizinkan.'
                    }
                />

                <div className="grid items-start gap-6 lg:grid-cols-3">
                    {/* Kolom kiri: Siluet, badge kepercayaan, & CTA utama (above the fold) */}
                    <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
                        <Card className="rounded-2xl border-border bg-card shadow-none">
                            <CardContent className="space-y-4">
                                <SitrPlaceholder />

                                <div className="flex flex-wrap gap-2">
                                    <Badge className="gap-1 bg-secondary font-medium text-primary">
                                        <BadgeCheck
                                            aria-hidden="true"
                                            className="size-3.5"
                                        />
                                        Identitas Terverifikasi
                                    </Badge>
                                    <Badge
                                        variant="outline"
                                        className="gap-1 border-border font-medium text-muted-foreground"
                                    >
                                        <FileCheck2
                                            aria-hidden="true"
                                            className="size-3.5 text-primary/70"
                                        />
                                        CV Terbit
                                    </Badge>
                                </div>

                                <Button
                                    asChild
                                    className="h-11 w-full gap-2 rounded-xl bg-[#125B44] text-sm font-semibold text-white hover:bg-[#0F4C39]"
                                >
                                    <Link href={create(candidate.id)}>
                                        <Send
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                        Ajukan ta&apos;aruf
                                    </Link>
                                </Button>

                                <div className="flex items-start gap-2.5 rounded-xl border border-primary/15 bg-secondary/50 px-3.5 py-2.5 text-xs text-muted-foreground">
                                    <ShieldCheck
                                        aria-hidden="true"
                                        className="mt-0.5 size-4 shrink-0 text-primary"
                                    />
                                    <p className="leading-relaxed">
                                        Foto dan kontak pribadi terlindungi
                                        Sitr. Hanya satu pengajuan aktif yang
                                        dapat berjalan dalam satu waktu.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </aside>

                    {/* Kolom kanan: Biodata terstruktur + ringkasan + alur ta'aruf */}
                    <section
                        aria-label="Biodata calon"
                        className="min-w-0 space-y-5 lg:col-span-2"
                    >
                        <Card className="rounded-2xl border-border bg-card shadow-none">
                            <CardContent className="space-y-4">
                                <div>
                                    <h2 className="text-base font-semibold text-foreground">
                                        Biodata Katalog
                                    </h2>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Informasi yang diizinkan calon untuk
                                        tahap perkenalan awal.
                                    </p>
                                </div>
                                {details.length ? (
                                    <dl className="divide-y divide-border/60">
                                        {details.map(
                                            ({ label, value, icon: Icon }) => (
                                                <div
                                                    key={label}
                                                    className="grid gap-1 py-3 text-sm first:pt-0 last:pb-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center sm:gap-4"
                                                >
                                                    <dt className="flex items-center gap-2 text-muted-foreground">
                                                        <Icon
                                                            aria-hidden="true"
                                                            className="size-4 shrink-0 text-primary/70"
                                                        />
                                                        {label}
                                                    </dt>
                                                    <dd className="wrap-break-word whitespace-pre-line font-medium text-foreground">
                                                        {value}
                                                    </dd>
                                                </div>
                                            ),
                                        )}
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
                            <Card className="rounded-2xl border-border bg-secondary/60 shadow-none">
                                <CardContent className="space-y-2">
                                    <h2 className="text-sm font-semibold text-primary">
                                        Tentang calon
                                    </h2>
                                    <p className="text-sm leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
                                        {candidate.summary}
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        <Card className="rounded-2xl border-border bg-card shadow-none">
                            <CardContent className="space-y-4">
                                <div>
                                    <h2 className="text-base font-semibold text-foreground">
                                        Alur Setelah Mengajukan Ta&apos;aruf
                                    </h2>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Proses berjalan bertahap dengan
                                        keterlibatan wali pendamping dari kedua
                                        pihak.
                                    </p>
                                </div>
                                <ol className="grid gap-3 sm:grid-cols-2">
                                    {taarufSteps.map((item) => (
                                        <li
                                            key={item.step}
                                            className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/50 p-3.5"
                                        >
                                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                                                {item.step}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-foreground">
                                                    {item.title}
                                                </p>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                                                    {item.description}
                                                </p>
                                            </div>
                                        </li>
                                    ))}
                                </ol>
                            </CardContent>
                        </Card>
                    </section>
                </div>
            </div>
        </>
    );
}
