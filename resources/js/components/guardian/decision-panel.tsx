import { router } from '@inertiajs/react';
import { ArrowUpRight, ChevronRight, Eye, HeartHandshake } from 'lucide-react';
import { useState } from 'react';
import { GuardianControlCard } from '@/components/guardian/guardian-control-card';
import { advanceStage } from '@/routes/guardian/interests';
import type { GuardianInterestItem } from '@/types/guardian';

interface DecisionPanelProps {
    interest: GuardianInterestItem;
    onOpenApprovals: () => void;
    onOpenTranscript: () => void;
}

export function DecisionPanel({
    interest,
    onOpenApprovals,
    onOpenTranscript,
}: DecisionPanelProps) {
    const [advancing, setAdvancing] = useState(false);

    const approvedCount = [
        interest.approvals.sender.approved,
        interest.approvals.receiver.approved,
        interest.approvals.sender_guardian.approved,
        interest.approvals.receiver_guardian.approved,
    ].filter(Boolean).length;

    const approvalSummary =
        approvedCount === 4
            ? 'Semua 4 pihak telah setuju'
            : `Menunggu persetujuan 4 pihak (${approvedCount}/4)`;

    const canAdvanceStage =
        interest.status === 'LANJUT' &&
        (interest.current_stage === 2 || interest.current_stage === 3);

    const handleAdvanceStage = () => {
        if (!canAdvanceStage || advancing) return;

        setAdvancing(true);
        router.post(
            advanceStage(interest.id).url,
            {},
            {
                preserveScroll: true,
                onFinish: () => setAdvancing(false),
            },
        );
    };

    return (
        <aside className="space-y-4">
            <div className="rounded-2xl border border-border/35 bg-white p-6">
                <h2 className="text-sm font-semibold text-[#1E322B]">
                    Keputusan Wali
                </h2>

                <div className="mt-4 divide-y divide-border">
                    <button
                        type="button"
                        onClick={onOpenApprovals}
                        className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:opacity-80"
                    >
                        <div className="flex items-start gap-3">
                            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#125B44]" />
                            <div>
                                <p className="text-sm font-medium text-[#1E322B]">
                                    Persetujuan empat pihak
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    {approvalSummary}
                                </p>
                            </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
                    </button>

                    <button
                        type="button"
                        onClick={onOpenTranscript}
                        className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:opacity-80"
                    >
                        <div className="flex items-start gap-3">
                            <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-[#125B44]" />
                            <div>
                                <p className="text-sm font-medium text-[#1E322B]">
                                    {interest.current_stage >= 4
                                        ? 'Lanjut ke khithbah'
                                        : 'Arahan & pemantauan ruang'}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    {interest.chat_room?.status === 'unlocked'
                                        ? 'Tinjau transkrip atau kirim arahan wali'
                                        : 'Ruang obrolan masih terkunci'}
                                </p>
                            </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
                    </button>
                </div>

                {canAdvanceStage && (
                    <button
                        type="button"
                        disabled={advancing}
                        onClick={handleAdvanceStage}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#125B44] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#0F4C39] disabled:opacity-50 cursor-pointer"
                    >
                        <span>
                            {advancing
                                ? 'Memproses...'
                                : interest.current_stage === 2
                                  ? 'Buka ruang ta’aruf calon (Tahap 3)'
                                  : 'Ajukan lanjut ke khithbah (Tahap 4)'}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            <GuardianControlCard interest={interest} />
        </aside>
    );
}
