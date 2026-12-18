import { IncomingCard } from '@/components/pengajuan/incoming/incoming-card';
import type { InterestCard } from '@/types/pengajuan';

interface IncomingTabProps {
    interests: InterestCard[];
}

export function IncomingTab({ interests }: IncomingTabProps) {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                    Ta’aruf masuk
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                    Lihat pengajuan yang dikirim calon kepada Anda.
                </p>
            </div>

            {interests.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-foreground">
                        Belum ada pengajuan masuk
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                        Pengajuan dari calon akan tampil di sini.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {interests.map((interest) => (
                        <IncomingCard key={interest.id} interest={interest} />
                    ))}
                </div>
            )}
        </section>
    );
}
