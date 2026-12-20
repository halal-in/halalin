import { Link } from '@inertiajs/react';
import { Check, ChevronRight, Clock, Pause, UserRound } from 'lucide-react';
import {
    incomingStatus,
    isAwaitingResponse,
} from '@/components/pengajuan/incoming/incoming-status';
import { formatShortDate } from '@/components/pengajuan/shared/format-date';
import {
    StatusBadge,
    type StatusBadgeTone,
} from '@/components/pengajuan/shared/status-badge';
import { show } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingCardProps {
    interest: InterestCard;
}

export function IncomingCard({ interest }: IncomingCardProps) {
    const status = incomingStatus(interest);
    const awaiting = isAwaitingResponse(interest);
    const { displayName, location } = interest.counterpart;
    const receivedDate = formatShortDate(interest.createdAt);

    const badgeTone: StatusBadgeTone =
        status.tone === 'waiting'
            ? 'waiting'
            : status.tone === 'active'
              ? 'success'
              : 'neutral';
    const badgeIcon =
        status.tone === 'waiting'
            ? Clock
            : status.tone === 'active'
              ? Check
              : Pause;

    const meta = [
        location,
        receivedDate ? `Diterima ${receivedDate}` : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <article className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                        <UserRound className="h-5 w-5" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-foreground sm:text-base">
                            {displayName}
                        </h3>
                        {meta && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {meta}
                            </p>
                        )}
                    </div>
                </div>
                <div className="self-start">
                    <StatusBadge
                        label={awaiting ? 'Menunggu tanggapan' : status.label}
                        tone={badgeTone}
                        icon={badgeIcon}
                    />
                </div>
            </div>

            {interest.message && (
                <blockquote className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-foreground/90">
                    “{interest.message}”
                </blockquote>
            )}

            <div className="mt-4 flex justify-end">
                <Link
                    href={show(interest.id).url}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:text-sm"
                >
                    <span>Lihat pengajuan</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
            </div>
        </article>
    );
}
