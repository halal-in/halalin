import { ArrowLeft, Eye, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Badge } from '@/components/ui/badge';

export type PortalViewMode = 'overview' | 'approvals' | 'transcript';

interface PortalHeaderProps {
    mode: PortalViewMode;
    guardianName: string;
    stage?: number;
    onBack?: () => void;
}

export function PortalHeader({
    mode,
    guardianName,
    stage = 1,
    onBack,
}: PortalHeaderProps) {
    if (mode === 'approvals') {
        return (
            <div>
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#125B44] hover:underline"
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
        return (
            <div>
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#125B44] hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Kembali ke pengawasan
                    </button>
                )}
                <PageHeader
                    eyebrow="Transkrip & arahan wali"
                    title="Obrolan terarah."
                    subtitle="Pantau percakapan secara transparan dan berikan arahan bila diperlukan."
                />
            </div>
        );
    }

    return (
        <div className="mb-8 flex flex-col justify-between gap-3 rounded-xl border-[1.5px] border-border/30 bg-white p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                    <h1 className="font-serif text-lg font-semibold tracking-tight text-[#1E322B]">
                        Portal Pengawasan Wali
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau persetujuan empat pihak dan dampingi obrolan
                        terarah secara transparan.
                    </p>
                </div>
            </div>
            <Badge
                variant="outline"
                className="w-fit border-emerald-600 bg-emerald-50 px-2 py-1 text-emerald-700"
            >
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                Mode Pengawasan Aktif
            </Badge>
        </div>
    );
}
