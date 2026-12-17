import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import {
    counterpartSummary,
    statusToneClass,
} from '@/components/pengajuan/incoming/incoming-status';
import { sentStatus } from '@/components/pengajuan/sent/sent-status';
import { show } from '@/routes/pengajuan';
import { index as taarufStatus } from '@/routes/taaruf';
import type { InterestCard } from '@/types/pengajuan';

interface SentCardProps {
    interest: InterestCard;
}

export function SentCard({ interest }: SentCardProps) {
    const status = sentStatus(interest);
    const summary = counterpartSummary(interest);
    const { displayName, guardianName } = interest.counterpart;

    return (
        <article className="rounded-2xl border border-[#E1E7DF] bg-white p-6 sm:p-8">
            <p
                className={`text-xs font-semibold tracking-wide uppercase ${statusToneClass[status.tone]}`}
            >
                {status.label}
            </p>
            <h3 className="mt-4 font-serif text-3xl font-bold text-[#1E322B]">
                {displayName}
            </h3>
            {summary && <p className="mt-3 text-sm text-gray-500">{summary}</p>}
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
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Link
                    href={show(interest.id).url}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#125B44] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39]"
                >
                    Lihat detail pengajuan
                    <ArrowRight className="h-4 w-4" />
                </Link>
                {interest.currentStage >= 2 && (
                    <Link
                        href={taarufStatus().url}
                        className="flex items-center justify-center gap-2 rounded-xl border border-[#125B44] bg-white px-4 py-3 text-sm font-semibold text-[#125B44] transition-colors hover:bg-[#EAF1EC]"
                    >
                        Lanjutkan ta’aruf
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                )}
            </div>
        </article>
    );
}
