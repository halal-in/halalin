import { ArrowLeft } from 'lucide-react';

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
            <header className="mb-6">
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#125B44] hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Kembali ke pengawasan
                    </button>
                )}
                <p className="text-xs font-bold tracking-wider text-[#125B44] uppercase">
                    PERSETUJUAN BERSAMA
                </p>
                <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#1E322B] sm:text-3xl lg:text-4xl">
                    Melangkah dengan restu.
                </h1>
                <p className="mt-1.5 text-sm text-gray-500">
                    TAHAP {stage} · Anda masuk sebagai Wali Pendamping (
                    {guardianName}).
                </p>
            </header>
        );
    }

    if (mode === 'transcript') {
        return (
            <header className="mb-6">
                {onBack && (
                    <button
                        type="button"
                        onClick={onBack}
                        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#125B44] hover:underline"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Kembali ke pengawasan
                    </button>
                )}
                <p className="text-xs font-bold tracking-wider text-[#125B44] uppercase">
                    TRANSKRIP &amp; ARAHAN WALI
                </p>
                <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#1E322B] sm:text-3xl lg:text-4xl">
                    Obrolan terarah.
                </h1>
                <p className="mt-1.5 text-sm text-gray-500">
                    Pantau percakapan secara transparan dan berikan arahan bila
                    diperlukan.
                </p>
            </header>
        );
    }

    return (
<<<<<<< HEAD
        <div className="flex flex-col justify-between gap-3 rounded-xl border-[1.5px] border-border bg-white p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                    <h1 className="text-lg text-black/70 font-semibold tracking-tight font-serif">
                        Portal Pengawasan Wali
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau persetujuan empat pihak dan dampingi obrolan terarah secara transparan.
                    </p>
                </div>
            </div>
            <Badge
                variant="outline"
                className="w-fit border-emerald-600 py-1 px-2 bg-emerald-50 text-emerald-70 text-black/70"
            >
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                Mode Pengawasan Aktif
            </Badge>
        </div>
=======
        <header className="mb-6">
            <p className="text-xs font-bold tracking-wider text-[#125B44] uppercase">
                PORTAL WALI
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#1E322B] sm:text-3xl lg:text-4xl">
                Mendampingi setiap langkah.
            </h1>
            <p className="mt-1.5 text-sm text-gray-500">
                {guardianName} · Wali Pendamping
            </p>
        </header>
>>>>>>> fe603f4896480f4120d99d72107843078b787ea8
    );
}
