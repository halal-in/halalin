import { PageHeader } from '@/components/pengajuan/shared/page-header';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingDetailProps {
    interest: InterestCard;
}

// Placeholder Fase 0: UI final dikerjakan di Fase 1.
export function IncomingDetail({ interest }: IncomingDetailProps) {
    return (
        <PageHeader
            eyebrow="Pengajuan masuk"
            title={interest.counterpart.displayName}
            subtitle="Tanggapi dengan tenang dan saling ridha."
        />
    );
}
