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
                className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#125B44]"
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
                <section className="rounded-2xl border border-[#E1E7DF] bg-white p-6 sm:p-8 lg:col-span-8">
                    <p
                        className={`text-xs font-semibold tracking-wide uppercase ${statusToneClass[status.tone]}`}
                    >
                        {status.label}
                    </p>
                    {summary && (
                        <p className="mt-4 text-sm text-gray-500">{summary}</p>
                    )}
                    {guardianName && (
                        <p className="mt-3 text-sm text-[#125B44]">
                            Didampingi wali: {guardianName}
                        </p>
                    )}
                    {interest.message && (
                        <blockquote className="mt-5 rounded-xl bg-[#F4F6F2] px-5 py-4 text-sm leading-relaxed text-[#1E322B]">
                            “{interest.message}”
                        </blockquote>
                    )}

                    <InputError
                        message={errors.interest}
                        className="mt-5 text-red-600 dark:text-red-600"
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
                                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#125B44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39]"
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
