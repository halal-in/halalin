import { PageHeader } from '@/components/pengajuan/shared/page-header';
import type { InterestCard } from '@/types/pengajuan';

interface SentDetailProps {
    interest: InterestCard;
}

// Placeholder Fase 0: UI final dikerjakan di Fase 1.
export function SentDetail({ interest }: SentDetailProps) {
    return (
        <PageHeader
            eyebrow="Pengajuan terkirim"
            title={interest.counterpart.displayName}
            subtitle="Pantau satu langkah ikhtiar Anda."
        />
    );
}
