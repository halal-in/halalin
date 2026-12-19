import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { index } from '@/routes/pengajuan';
import type { InterestCard, LastMessage } from '@/types/pengajuan';

interface EndedStatusProps {
    interest: InterestCard;
    lastMessage: LastMessage | null;
}

export function EndedStatus({ interest, lastMessage }: EndedStatusProps) {
    const tab = interest.viewerRole === 'sender' ? 'terkirim' : 'masuk';
    return (
        <>
            <Link
                href={index({ query: { tab } }).url}
                className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-primary"
            >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Kembali ke pengajuan
            </Link>
            <PageHeader
                eyebrow="Pengajuan berakhir"
                title={interest.counterpart.displayName}
                subtitle="Tetap saling menghormati dan mendoakan."
            />
            {lastMessage && (
                <section className="max-w-2xl rounded-2xl border border-border bg-card p-4 sm:p-6">
                    <h2 className="font-serif text-xl font-semibold text-heading">
                        Pesan terakhir
                    </h2>
                    <p className="mt-3 text-sm font-semibold">{lastMessage.senderName}</p>
                    <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap">
                        {lastMessage.content}
                    </p>
                </section>
            )}
        </>
    );
}
