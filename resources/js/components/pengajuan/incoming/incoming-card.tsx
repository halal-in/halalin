import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import {
    counterpartSummary,
    incomingStatus,
    statusToneClass,
} from '@/components/pengajuan/incoming/incoming-status';
import { show } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingCardProps {
    interest: InterestCard;
    featured?: boolean;
}

export function IncomingCard({
    interest,
    featured = false,
}: IncomingCardProps) {
    const status = incomingStatus(interest);
    const { displayName, age, guardianName } = interest.counterpart;

    if (!featured) {
        const { occupation, location } = interest.counterpart;

        return (
            <article className="rounded-2xl border border-border bg-card p-6">
                <p
                    className={`text-xs font-semibold tracking-wide uppercase ${statusToneClass[status.tone]}`}
                >
                    {status.label}
                </p>
                <h3 className="mt-2 text-lg font-semibold text-foreground">
                    {displayName}
                    {age !== null && ` · ${age}`}
                </h3>
                {(occupation || location) && (
                    <p className="mt-1 text-sm text-muted-foreground">
                        {[occupation, location].filter(Boolean).join(' · ')}
                    </p>
                )}
                <Link
                    href={show(interest.id).url}
                    className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                    Lihat pengajuan
                    <ArrowRight className="h-3.5 w-3.5" />
                </Link>
            </article>
        );
    }

    const summary = counterpartSummary(interest);

    return (
        <article className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <p
                className={`text-xs font-semibold tracking-wide uppercase ${statusToneClass[status.tone]}`}
            >
                {status.label}
            </p>
            <h3 className="mt-4 font-serif text-3xl font-bold text-foreground">
                {displayName}
            </h3>
            {summary && <p className="mt-3 text-sm text-muted-foreground">{summary}</p>}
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
            <Link
                href={show(interest.id).url}
                className="mt-5 flex w-full items-center justify-center rounded-xl bg-[#125B44] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39]"
            >
                Tinjau profil &amp; tanggapi
            </Link>
        </article>
    );
}
