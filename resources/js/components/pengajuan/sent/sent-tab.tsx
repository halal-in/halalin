import { Link } from '@inertiajs/react';
import { SentCard } from '@/components/pengajuan/sent/sent-card';
import { index as directoryIndex } from '@/routes/directory';
import type { InterestCard } from '@/types/pengajuan';

interface SentTabProps {
    interests: InterestCard[];
}

export function SentTab({ interests }: SentTabProps) {
    if (interests.length === 0) {
        return (
            <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
                <p className="text-sm font-semibold text-foreground">
                    Belum ada pengajuan terkirim
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                    Pengajuan yang Anda kirim dari direktori akan tampil di
                    sini.
                </p>
                <Link
                    href={directoryIndex().url}
                    className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#125B44] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39]"
                >
                    Buka direktori
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {interests.map((interest) => (
                <SentCard key={interest.id} interest={interest} />
            ))}
        </div>
    );
}
