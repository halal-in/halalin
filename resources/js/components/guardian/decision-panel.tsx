import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    ArrowUpRight,
    ChevronRight,
    Eye,
    HeartHandshake,
    PauseCircle,
    PlayCircle,
} from 'lucide-react';
import { useState } from 'react';
import { GuardianControlCard } from '@/components/guardian/guardian-control-card';
import { advanceStage, pause } from '@/routes/guardian/interests';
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
    const [togglingPause, setTogglingPause] = useState(false);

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

    const waitingOtherGuardianForStage3 =
        interest.current_stage === 2 && interest.has_guardian_chat_approved;

    const canTogglePause =
        interest.status !== 'BERHENTI' && interest.current_stage >= 2;

    const handleAdvanceStage = () => {
        if (!canAdvanceStage || waitingOtherGuardianForStage3 || advancing) {
            return;
        }

        setAdvancing(true);
        router.post(
            advanceStage(interest.id).url,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Tahap ta\'aruf berhasil dilanjutkan.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal melanjutkan tahap ta\'aruf.');
                },
                onFinish: () => setAdvancing(false),
            },
        );
    };

    const handleTogglePause = () => {
        if (!canTogglePause || togglingPause) return;

        setTogglingPause(true);
        router.post(
            pause(interest.id).url,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Status jeda ta\'aruf diperbarui.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal memperbarui status jeda.');
                },
                onFinish: () => setTogglingPause(false),
            },
        );
    };

    return (
        <aside className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
                <h2 className="font-serif text-xl font-semibold text-heading">
                    Keputusan Wali
                </h2>

                <div className="mt-4 divide-y divide-border">
                    <button
                        type="button"
                        onClick={onOpenApprovals}
                        className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:opacity-80"
                    >
                        <div className="flex items-start gap-3">
                            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <div>
                                <p className="text-sm font-medium text-foreground">
                                    Persetujuan empat pihak
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {approvalSummary}
                                </p>
                            </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>

                    <button
                        type="button"
                        onClick={onOpenTranscript}
                        className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:opacity-80"
                    >
                        <div className="flex items-start gap-3">
                            <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <div>
                                <p className="text-sm font-medium text-foreground">
                                    {interest.current_stage >= 4
                                        ? 'Lanjut ke khithbah'
                                        : 'Arahan & pemantauan ruang'}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {interest.chat_room?.status === 'unlocked'
                                        ? 'Tinjau transkrip atau kirim arahan wali'
                                        : 'Ruang obrolan masih terkunci'}
                                </p>
                            </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                </div>

                {canAdvanceStage && (
                    <button
                        type="button"
                        disabled={advancing || waitingOtherGuardianForStage3}
                        onClick={handleAdvanceStage}
                        className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <span>
                            {advancing
                                ? 'Memproses...'
                                : waitingOtherGuardianForStage3
                                  ? 'Menunggu persetujuan wali lainnya'
                                  : interest.current_stage === 2
                                    ? 'Setujui buka ruang ta’aruf (Tahap 3)'
                                    : 'Ajukan lanjut ke khithbah (Tahap 4)'}
                        </span>
                        {!waitingOtherGuardianForStage3 && (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                    </button>
                )}

                {canTogglePause && (
                    <button
                        type="button"
                        disabled={togglingPause}
                        onClick={handleTogglePause}
                        className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
                    >
                        {interest.status === 'JEDA' ? (
                            <>
                                <PlayCircle className="h-3.5 w-3.5 text-primary" />
                                <span>
                                    {togglingPause
                                        ? 'Memproses...'
                                        : 'Lanjutkan sesi ta’aruf'}
                                </span>
                            </>
                        ) : (
                            <>
                                <PauseCircle className="h-3.5 w-3.5 text-warning-foreground" />
                                <span>
                                    {togglingPause
                                        ? 'Memproses...'
                                        : 'Jeda sementara untuk musyawarah'}
                                </span>
                            </>
                        )}
                    </button>
                )}
            </div>

            <GuardianControlCard interest={interest} />
        </aside>
    );
}
