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
            <div className="rounded-2xl border border-[#E1E7DF] bg-white p-4 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-sm font-semibold text-[#1E322B]">
                        Pasangan yang didampingi
                    </h2>
                    <span className="shrink-0 text-xs font-medium text-[#125B44]">
                        Hari ke-{interest.days_elapsed}
                    </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-5 sm:mt-5 sm:grid-cols-2 sm:gap-6">
                    <div>
                        <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                            CALON DAMPINGAN ANDA
                        </p>
                        <p className="mt-1.5 font-serif text-lg font-bold text-[#1E322B] sm:text-xl">
                            {interest.ward.name}
                        </p>
                        {wardMeta && (
                            <p className="mt-1 text-xs text-gray-500">
                                {wardMeta}
                            </p>
                        )}
                    </div>

                    <div>
                        <p className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                            CALON PASANGAN
                        </p>
                        <p className="mt-1.5 font-serif text-lg font-bold text-[#1E322B] sm:text-xl">
                            {interest.counterpart.name}
                        </p>
                        {counterpartMeta && (
                            <p className="mt-1 text-xs text-gray-500">
                                {counterpartMeta}
                            </p>
                        )}
                    </div>
                </div>

                <div className="mt-5 border-t border-[#E1E7DF] pt-4">
                    <p className="text-xs font-medium text-[#125B44]">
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
                        ? 'border-rose-200 bg-rose-50/70'
                        : 'border-[#D8E5DC] bg-[#EAF1EC]'
                }`}
            >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1E322B]">
                    <ShieldCheck
                        className={`h-4 w-4 ${
                            isStopped ? 'text-rose-700' : 'text-[#125B44]'
                        }`}
                    />
                    <span>
                        {isStopped
                            ? 'Sesi ta’aruf berakhir · Arsip hanya baca'
                            : 'Pengawasan aktif · Hanya baca'}
                    </span>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    {isStopped
                        ? interest.end_reason ||
                          'Proses ta’aruf telah dihentikan secara santun oleh Wali.'
                        : 'Pesan calon terkunci otomatis jika salah satu wali meninggalkan ruang.'}
                </p>

                <button
                    type="button"
                    onClick={onOpenTranscript}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#125B44] hover:underline"
                >
                    <span>Baca transkrip percakapan</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}
