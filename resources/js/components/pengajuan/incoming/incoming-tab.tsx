import { IncomingCard } from '@/components/pengajuan/incoming/incoming-card';
import { isAwaitingResponse } from '@/components/pengajuan/incoming/incoming-status';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingTabProps {
    interests: InterestCard[];
}

export function IncomingTab({ interests }: IncomingTabProps) {
    if (interests.length === 0) {
        return (
            <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
                <p className="text-sm font-semibold text-foreground">
                    Belum ada pengajuan masuk
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                    Pengajuan dari calon akan tampil di sini.
                </p>
            </div>
        );
    }

    // Daftar dari server: yang menunggu jawaban di atas. Hanya yang pertama
    // ditampilkan lebar, sesuai mockup.
    return (
        <div className="space-y-4">
            {interests.map((interest, position) => (
                <IncomingCard
                    key={interest.id}
                    interest={interest}
                    featured={position === 0 && isAwaitingResponse(interest)}
                />
            ))}
        </div>
    );
}
