import { Link } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, Eye, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Badge } from '@/components/ui/badge';
import type { GuardianInterestItem } from '@/types/guardian';

export type PortalViewMode = 'overview' | 'approvals' | 'transcript';

interface PortalHeaderProps {
    mode: PortalViewMode;
    guardianName: string;
    stage?: number;
    onBack?: () => void;
    interest: GuardianInterestItem;
    onOpenApprovals: () => void;
}

export function PortalHeader({
    mode,
    guardianName,
    stage = 1,
    onBack,
    interest,
    onOpenApprovals,
}: PortalHeaderProps) {
    if (mode === 'approvals') {
        return (
            <div>
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Kembali ke pengawasan
                    </button>
                )}
                <PageHeader
                    eyebrow="Persetujuan bersama"
                    title="Melangkah dengan restu."
                    subtitle={`Tahap ${stage} · Anda masuk sebagai Wali Pendamping (${guardianName}).`}
                />
            </div>
        );
    }

    if (mode === 'transcript') {
        const approvedCount = interest?.approvals
            ? [
                  interest.approvals.sender.approved,
                  interest.approvals.receiver.approved,
                  interest.approvals.sender_guardian.approved,
                  interest.approvals.receiver_guardian.approved,
              ].filter(Boolean).length
            : 0;

        const approvalSummary =
            approvedCount === 4
                ? 'Semua 4 pihak telah setuju'
                : `Menunggu persetujuan 4 pihak (${approvedCount}/4)`;

        return (
            <div>
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Kembali ke pengawasan
                    </button>
                )}
                <div className='flex w-full justify-between'>
                    <PageHeader
                        eyebrow="Transkrip & arahan wali"
                        title="Obrolan terarah."
                        subtitle="Pantau percakapan secara transparan dan berikan arahan bila diperlukan."
                    />

                    <button
                        type="button"
                        onClick={onOpenApprovals}
                        className="flex w-fit border h-fit px-4 rounded-2xl text-primary border-input items-center justify-between gap-3 py-3.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                        <div className="flex items-start gap-3">
                            <Eye className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                                <p className="text-sm font-medium">
                                    Persetujuan empat pihak
                                </p>
                                <p className="mt-0.5 text-xs">
                                    {approvalSummary}
                                </p>
                            </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="mb-8 flex flex-col justify-between gap-3 rounded-xl border-[1.5px] border-border/30 bg-card p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-primary">
                    <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                    <h1 className="font-serif text-lg font-semibold tracking-tight text-foreground">
                        Portal Pengawasan Wali
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau persetujuan empat pihak dan dampingi obrolan
                        terarah secara transparan.
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
                <Badge
                    variant="outline"
                    className="w-fit border-emerald-600 bg-secondary px-2 py-1 text-primary"
                >
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    Mode Pengawasan Aktif
                </Badge>
            </div>
        </div>
    );
}
