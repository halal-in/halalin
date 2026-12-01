import type { InterestCard } from '@/types/pengajuan';

interface IncomingTabProps {
    interests: InterestCard[];
}

// Placeholder Fase 0: UI final dikerjakan di Fase 1.
export function IncomingTab({ interests }: IncomingTabProps) {
    return (
        <div className="rounded-2xl border border-[#E1E7DF] bg-white px-6 py-14 text-center text-sm text-gray-500">
            {interests.length === 0
                ? 'Belum ada pengajuan masuk.'
                : `${interests.length} pengajuan masuk.`}
        </div>
    );
}
