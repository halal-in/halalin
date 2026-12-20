import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Lock } from 'lucide-react';
import InputError from '@/components/input-error';
import { AcceptDialog } from '@/components/pengajuan/incoming/accept-dialog';
import { DeclineDialog } from '@/components/pengajuan/incoming/decline-dialog';
import {
    counterpartSummary,
    incomingStatus,
    isAwaitingResponse,
    statusToneClass,
} from '@/components/pengajuan/incoming/incoming-status';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { index } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingDetailProps {
    interest: InterestCard;
}

export function IncomingDetail({ interest }: IncomingDetailProps) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const status = incomingStatus(interest);
    const awaiting = isAwaitingResponse(interest);
    const summary = counterpartSummary(interest);
    const { guardianName } = interest.counterpart;

    return (
        <>
            <Link
                href={index({ query: { tab: 'masuk' } }).url}
                className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-primary"
            >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke pengajuan
            </Link>

            <PageHeader
                eyebrow="Pengajuan masuk"
                title={interest.counterpart.displayName}
                subtitle="Tanggapi dengan tenang dan saling ridha."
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
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <AcceptDialog
                                    interest={interest}
                                    disabled={interest.isLocked}
                                />
                                <DeclineDialog interest={interest} />
                            </div>
                            {interest.isLocked && (
                                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                    Anda sedang menjalani proses ta’aruf lain,
                                    sehingga pengajuan ini belum bisa diterima.
                                    Menolak tetap bisa dilakukan.
                                </p>
                            )}
                        </div>
                    )}
                </section>

                <aside className="lg:col-span-4">
                    {awaiting ? (
                        <InfoCard
                            title="Satu proses ta’aruf dalam satu waktu"
                            description="Jika pengajuan ini diterima, pengajuan calon lainnya dikunci sampai proses selesai atau ditolak."
                        />
                    ) : (
                        <InfoCard
                            icon={Lock}
                            title="Pendampingan wali"
                            description="Ruang ta’aruf dibuka setelah kedua wali menyetujui. Zawjan akan memberi tahu Anda."
                        />
                    )}
                </aside>
            </div>
        </>
    );
}
