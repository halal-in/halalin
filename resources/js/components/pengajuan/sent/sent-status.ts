import {
    isAwaitingResponse,
    type IncomingStatus,
} from '@/components/pengajuan/incoming/incoming-status';
import type { InterestCard } from '@/types/pengajuan';

export function sentStatus(interest: InterestCard): IncomingStatus {
    if (isAwaitingResponse(interest)) {
        const deadline =
            interest.daysLeft === null
                ? ''
                : interest.daysLeft === 0
                  ? ' · Hari terakhir'
                  : ` · ${interest.daysLeft} hari lagi`;

        return { label: `Menunggu jawaban calon${deadline}`, tone: 'waiting' };
    }

    if (interest.status === 'JEDA' && interest.currentStage === 1) {
        return { label: 'Menunggu persetujuan wali', tone: 'neutral' };
    }

    if (interest.status === 'JEDA') {
        return { label: 'Dijeda wali', tone: 'neutral' };
    }

    return {
        label: `Ta’aruf berjalan · Tahap ${interest.currentStage}`,
        tone: 'active',
    };
}
