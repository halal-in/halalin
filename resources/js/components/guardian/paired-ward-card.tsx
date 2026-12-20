import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { GuardianInterestItem } from '@/types/guardian';

interface PairedWardCardProps {
    interest: GuardianInterestItem;
    onOpenTranscript: () => void;
}

export function PairedWardCard({
    interest,
    onOpenTranscript,
}: PairedWardCardProps) {
    const isStopped = interest.status === 'BERHENTI';
    const isPaused = interest.status === 'JEDA';

    const wardMeta = [
        interest.ward.age ? `${interest.ward.age} tahun` : null,
        interest.ward.location,
    ]
        .filter(Boolean)
        .join(' · ');

    const counterpartMeta = [
        interest.counterpart.age ? `${interest.counterpart.age} tahun` : null,
        interest.counterpart.location,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <div className="space-y-4">
            {/* Card Pasangan yang Didampingi */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="font-serif text-xl font-semibold text-heading">
                        Pasangan yang didampingi
                    </h2>
                    <span className="shrink-0 text-xs font-medium text-primary">
                        Hari ke-{interest.days_elapsed}
                    </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-5 sm:mt-5 sm:grid-cols-2 sm:gap-6">
                    <div>
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            CALON DAMPINGAN ANDA
                        </p>
                        <p className="mt-1.5 font-serif text-lg font-bold text-foreground sm:text-xl">
                            {interest.ward.name}
                        </p>
                        {wardMeta && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                {wardMeta}
                            </p>
                        )}
                    </div>

                    <div>
                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            CALON PASANGAN
                        </p>
                        <p className="mt-1.5 font-serif text-lg font-bold text-foreground sm:text-xl">
                            {interest.counterpart.name}
                        </p>
                        {counterpartMeta && (
                            <p className="mt-1 text-xs text-muted-foreground">
                                {counterpartMeta}
                            </p>
                        )}
                    </div>
                </div>

                <div className="mt-5 border-t border-border pt-4">
                    <p className="text-xs font-medium text-primary">
                        {interest.stage_label}
                        {isPaused ? ' · Dijeda untuk musyawarah' : ''}
                        {isStopped ? ' · Sesi dihentikan' : ''}
                    </p>
                </div>
            </div>

            {/* Card Pengawasan Aktif */}
            <div
                className={`rounded-2xl border p-6 ${
                    isStopped
                        ? 'border-danger-foreground/30 bg-danger/70'
                        : 'border-border bg-secondary'
                }`}
            >
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <ShieldCheck
                        className={`h-4 w-4 ${
                            isStopped ? 'text-danger-foreground' : 'text-primary'
                        }`}
                    />
                    <span>
                        {isStopped
                            ? 'Sesi ta’aruf berakhir · Arsip hanya baca'
                            : 'Pengawasan aktif · Hanya baca'}
                    </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {isStopped
                        ? interest.end_reason ||
                          'Proses ta’aruf telah dihentikan secara santun oleh Wali.'
                        : 'Pesan calon terkunci otomatis jika salah satu wali meninggalkan ruang.'}
                </p>

                <button
                    type="button"
                    onClick={onOpenTranscript}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                    <span>Baca transkrip percakapan</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}
