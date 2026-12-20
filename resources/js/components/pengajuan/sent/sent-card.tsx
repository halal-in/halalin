import { Link } from '@inertiajs/react';
import { Check, Clock, Pause, UserRound, X } from 'lucide-react';
import { sentStatus } from '@/components/pengajuan/sent/sent-status';
import { formatShortDate } from '@/components/pengajuan/shared/format-date';
import {
    StatusBadge,
    type StatusBadgeTone,
} from '@/components/pengajuan/shared/status-badge';
import { show } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

interface SentCardProps {
    interest: InterestCard;
}

function resolveSentBadge(interest: InterestCard): {
    label: string;
    tone: StatusBadgeTone;
    icon: typeof Check;
} {
    if (interest.status === 'BERHENTI') {
        if (interest.endType === 'declined') {
            return { label: 'Ditolak', tone: 'danger', icon: X };
        }
        if (interest.endType === 'cancelled') {
            return { label: 'Dibatalkan', tone: 'neutral', icon: X };
        }
        if (interest.endType === 'expired') {
            return { label: 'Kedaluwarsa', tone: 'neutral', icon: Clock };
        }

        return { label: 'Selesai', tone: 'success', icon: Check };
    }

    const status = sentStatus(interest);
    if (status.tone === 'waiting') {
        return { label: 'Menunggu jawaban', tone: 'waiting', icon: Clock };
    }
    if (status.tone === 'active') {
        return {
            label: `Berjalan · Tahap ${interest.currentStage}`,
            tone: 'success',
            icon: Check,
        };
    }

    return { label: status.label, tone: 'neutral', icon: Pause };
}

export function SentCard({ interest }: SentCardProps) {
    const badge = resolveSentBadge(interest);
    const { displayName, location } = interest.counterpart;
    const sentDate = formatShortDate(interest.createdAt);

    const meta = [location, sentDate ? `Diajukan ${sentDate}` : null]
        .filter(Boolean)
        .join(' · ');

    return (
        <Link
            href={show(interest.id).url}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between"
        >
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
            <div className="self-start sm:self-center">
                <StatusBadge
                    label={badge.label}
                    tone={badge.tone}
                    icon={badge.icon}
                />
            </div>
        </Link>
    );
}
