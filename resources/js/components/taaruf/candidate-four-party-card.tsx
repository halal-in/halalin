import { CheckCircle2, Clock } from 'lucide-react';

interface FourPartyApprovals {
    sender: boolean;
    receiver: boolean;
    sender_guardian: boolean;
    receiver_guardian: boolean;
}

interface CandidateFourPartyCardProps {
    currentStage: number;
    stage1Approvals: FourPartyApprovals;
    stage4Approvals: FourPartyApprovals;
}

function ApprovalGrid({
    title,
    approvals,
}: {
    title: string;
    approvals: FourPartyApprovals;
}) {
    const parties = [
        { label: 'Calon Pengaju', approved: approvals.sender },
        { label: 'Calon Penerima', approved: approvals.receiver },
        { label: 'Wali Pengaju', approved: approvals.sender_guardian },
        { label: 'Wali Penerima', approved: approvals.receiver_guardian },
    ];

    return (
        <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {parties.map((party) => (
                    <div
                        key={party.label}
                        className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                            party.approved
                                ? 'border-primary/30 bg-secondary/50'
                                : 'border-border bg-muted/60'
                        }`}
                    >
                        <span className="text-sm font-medium text-foreground">
                            {party.label}
                        </span>

                        {party.approved ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                                <CheckCircle2 className="h-4 w-4" />
                                Sudah Setuju
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-foreground">
                                <Clock className="h-4 w-4" />
                                Menunggu
                            </span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function CandidateFourPartyCard({
    currentStage,
    stage1Approvals,
    stage4Approvals,
}: CandidateFourPartyCardProps) {
    return (
        <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm">
            <div>
                <h2 className="text-lg font-semibold text-foreground">
                    Status Persetujuan 4 Pihak
                </h2>
                <p className="text-sm text-muted-foreground">
                    Transparansi persetujuan dari kedua calon dan masing-masing wali.
                </p>
            </div>

            <ApprovalGrid
                title="Tahap 1 — Persetujuan Awal"
                approvals={stage1Approvals}
            />

            {currentStage >= 4 && (
                <div className="border-t border-border pt-5">
                    <ApprovalGrid
                        title="Tahap 4 — Persetujuan Khithbah"
                        approvals={stage4Approvals}
                    />
                </div>
            )}
        </div>
    );
}