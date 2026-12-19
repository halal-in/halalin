import { ArrowLeft, ChevronRight } from 'lucide-react';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import type { GuardianInterestItem } from '@/types/guardian';

export type PortalViewMode = 'overview' | 'approvals' | 'transcript';

interface PortalHeaderProps {
    mode: PortalViewMode;
    interest: GuardianInterestItem | null;
    onBack: () => void;
    onOpenApprovals: () => void;
}

export function PortalHeader({
    mode,
    interest,
    onBack,
    onOpenApprovals,
}: PortalHeaderProps) {
    if (!interest || mode === 'overview') {
        return (
            <PageHeader
                eyebrow="Pendamping"
                title="Portal Pengawasan Wali"
                subtitle="Tinjau persetujuan empat pihak dan dampingi percakapan keluarga Anda."
            />
        );
    }

    const transcript = mode === 'transcript';
    const approved = Object.values(interest.approvals).filter(
        (party) => party.approved,
    ).length;

    return (
        <>
            <button
                type="button"
                onClick={onBack}
                className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-heading focus-visible:ring-2 focus-visible:ring-ring"
            >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Kembali
            </button>
            <PageHeader
                eyebrow={interest.stage_label}
                title={transcript ? 'Transkrip dan arahan wali' : 'Status persetujuan'}
                subtitle={`${interest.ward.name} dan ${interest.counterpart.name}`}
                action={
                    transcript && (
                        <button
                            type="button"
                            onClick={onOpenApprovals}
                            className="flex min-h-11 items-center gap-3 rounded-xl border border-input bg-card px-4 py-3 text-sm font-semibold text-primary hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            Persetujuan ({approved}/4)
                            <ChevronRight className="size-4" aria-hidden="true" />
                        </button>
                    )
                }
            />
        </>
    );
}
