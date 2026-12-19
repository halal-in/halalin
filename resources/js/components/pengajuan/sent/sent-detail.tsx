import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import InputError from '@/components/input-error';
import {
    counterpartSummary,
    isAwaitingResponse,
    statusToneClass,
} from '@/components/pengajuan/incoming/incoming-status';
import { CancelDialog } from '@/components/pengajuan/sent/cancel-dialog';
import { sentStatus } from '@/components/pengajuan/sent/sent-status';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { index } from '@/routes/pengajuan';
import { index as taarufStatus } from '@/routes/taaruf';
import type { InterestCard } from '@/types/pengajuan';

interface SentDetailProps {
    interest: InterestCard;
}

export function SentDetail({ interest }: SentDetailProps) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const status = sentStatus(interest);
    const awaiting = isAwaitingResponse(interest);
    const summary = counterpartSummary(interest);
    const { guardianName } = interest.counterpart;

    return (
        <>
            <Link
                href={index({ query: { tab: 'terkirim' } }).url}
                className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-primary"
            >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke pengajuan
            </Link>

            <PageHeader
                eyebrow="Pengajuan terkirim"
                title={interest.counterpart.displayName}
                subtitle="Pantau satu langkah ikhtiar Anda."
            />

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 lg:col-span-8">
                    <p
                        className={`text-xs font-semibold tracking-wide uppercase ${statusToneClass[status.tone]}`}
                    >
                        {status.label}
                    </p>
                    {summary && (
                        <p className="mt-4 text-sm text-muted-foreground">{summary}</p>
                    )}
                    {guardianName && (
                        <p className="mt-3 text-sm text-primary">
                            Didampingi wali: {guardianName}
                        </p>
                    )}
                    {interest.message && (
                        <blockquote className="mt-5 rounded-xl bg-muted px-5 py-4 text-sm leading-relaxed text-foreground">
                            “{interest.message}”
                        </blockquote>
                    )}

                    <InputError
                        message={errors.interest}
                        className="mt-5 text-danger-foreground"
                    />

                    {awaiting && (
                        <div className="mt-6">
                            <CancelDialog interest={interest} />
                        </div>
                    )}

                    {interest.currentStage >= 2 && (
                        <div className="mt-6">
                            <Link
                                href={taarufStatus().url}
                                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                            >
                                Buka status ta’aruf
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                    )}
                </section>

                <aside className="lg:col-span-4">
                    {awaiting ? (
                        <InfoCard
                            icon={Lock}
                            title="Menunggu jawaban calon"
                            description="Selama pengajuan ini menunggu jawaban, pencarian dan pengajuan ke calon lain dikunci sementara."
                        />
                    ) : interest.currentStage === 1 ? (
                        <InfoCard
                            icon={Lock}
                            title="Pendampingan wali"
                            description="Calon penerima telah menyetujui pengajuan Anda. Ruang ta’aruf dibuka setelah kedua wali menyetujui."
                        />
                    ) : (
                        <InfoCard
                            title="Proses ta’aruf berjalan"
                            description="Pantau tahapan ta’aruf, persetujuan wali, dan akses ruang obrolan pada halaman Status Ta’aruf."
                        />
                    )}
                </aside>
            </div>
        </>
    );
}
