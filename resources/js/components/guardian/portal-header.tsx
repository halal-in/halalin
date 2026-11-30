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
    );
}
