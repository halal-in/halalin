import type { InterestCard } from '@/types/pengajuan';

interface SentTabProps {
    interests: InterestCard[];
}

// Placeholder Fase 0: UI final dikerjakan di Fase 1.
export function SentTab({ interests }: SentTabProps) {
    return (
        <div className="rounded-2xl border border-[#E1E7DF] bg-white px-6 py-14 text-center text-sm text-gray-500">
            {interests.length === 0
                ? 'Belum ada pengajuan terkirim.'
                : `${interests.length} pengajuan terkirim.`}
        </div>
    );
}
