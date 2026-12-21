import { PageHeader } from '@/components/pengajuan/shared/page-header';
import type { InterestCard, LastMessage } from '@/types/pengajuan';

interface EndedStatusProps {
    interest: InterestCard;
    lastMessage: LastMessage | null;
}

// Placeholder Fase 0: UI final dikerjakan di Fase 1.
export function EndedStatus({ interest, lastMessage }: EndedStatusProps) {
    return (
        <>
            <PageHeader
                eyebrow="Status pengajuan"
                title={interest.counterpart.displayName}
                subtitle="Tetap saling menghormati dan mendoakan."
            />
            {lastMessage && (
                <p className="text-sm text-muted-foreground">
                    {lastMessage.senderName}: {lastMessage.content}
                </p>
            )}
        </>
    );
}
