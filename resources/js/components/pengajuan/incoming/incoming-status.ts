import type { InterestCard } from '@/types/pengajuan';

export interface IncomingStatus {
    label: string;
    tone: 'waiting' | 'neutral' | 'active';
}

export function isAwaitingResponse(interest: InterestCard): boolean {
    return (
        interest.status === 'JEDA' &&
        interest.currentStage === 1 &&
        !interest.receiverApproved
    );
}

export function incomingStatus(interest: InterestCard): IncomingStatus {
    if (isAwaitingResponse(interest)) {
        const deadline =
            interest.daysLeft === null
                ? ''
                : interest.daysLeft === 0
                  ? ' · Hari terakhir'
                  : ` · ${interest.daysLeft} hari lagi`;

        return { label: `Menunggu tanggapan${deadline}`, tone: 'waiting' };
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

export const statusToneClass: Record<IncomingStatus['tone'], string> = {
    waiting: 'text-warning-foreground',
    neutral: 'text-muted-foreground',
    active: 'text-primary',
};

export function counterpartSummary(interest: InterestCard): string {
    const { age, occupation, location } = interest.counterpart;

    return [age !== null ? `${age} tahun` : null, occupation, location]
        .filter(Boolean)
        .join(' · ');
}
