import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { SentCard } from '@/components/pengajuan/sent/sent-card';
import { index as directoryIndex } from '@/routes/directory';
import type { InterestCard } from '@/types/pengajuan';

interface SentTabProps {
    interests: InterestCard[];
}

export function SentTab({ interests }: SentTabProps) {
    return (
        <section className="space-y-4">
            <div>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                    Ta’aruf terkirim
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                    Lihat riwayat dan status pengajuan yang pernah Anda kirim.
                </p>
            </div>

            {interests.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-foreground">
                        Belum ada pengajuan terkirim
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                        Pengajuan yang Anda kirim dari direktori akan tampil di
                        sini.
                    </p>
                    <Link
                        href={directoryIndex().url}
                        className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                        <span>Buka direktori</span>
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            ) : (
                <div className="space-y-3">
                    {interests.map((interest) => (
                        <SentCard key={interest.id} interest={interest} />
                    ))}
                </div>
            )}
        </section>
    );
}
