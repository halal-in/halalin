import { Check, Clock, PauseCircle, XCircle } from 'lucide-react';

interface StageStepperProps {
    currentStage: number;
    status: 'LANJUT' | 'JEDA' | 'BERHENTI' | string;
    daysElapsed: number;
}

const STAGES = [
    { step: 1, title: 'Persetujuan Awal', description: 'Restu awal 4 pihak' },
    { step: 2, title: 'Diskusi Wali', description: 'Pendampingan & arahan wali' },
    { step: 3, title: 'Taaruf Terarah', description: 'Komunikasi terpantau' },
    { step: 4, title: 'Persetujuan Khithbah', description: 'Finalisasi kesepakatan' },
];

const STATUS_STYLES: Record<string, { label: string; className: string; icon: typeof Clock }> = {
    LANJUT: {
        label: 'LANJUT',
        className: 'bg-secondary text-primary border-primary/30',
        icon: Clock,
    },
    JEDA: {
        label: 'JEDA',
        className: 'bg-warning text-warning-foreground border-warning-foreground/30',
        icon: PauseCircle,
    },
    BERHENTI: {
        label: 'BERHENTI',
        className: 'bg-danger text-danger-foreground border-danger-foreground/30',
        icon: XCircle,
    },
};

export default function StageStepper({
    currentStage,
    status,
    daysElapsed,
}: StageStepperProps) {
    const badge = STATUS_STYLES[status] ?? STATUS_STYLES.LANJUT;
    const StatusIcon = badge.icon;

    return (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-foreground">
                        Progres Taaruf
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Hari ke-{daysElapsed} dalam proses taaruf
                    </p>
                </div>

                <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}
                >
                    <StatusIcon className="h-3.5 w-3.5" />
                    {badge.label}
                </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                {STAGES.map((item) => {
                    const isCompleted = currentStage > item.step;
                    const isCurrent = currentStage === item.step;

                    return (
                        <div
                            key={item.step}
                            className={`relative flex items-start gap-3 rounded-lg border p-3.5 transition ${
                                isCurrent
                                    ? 'border-emerald-500 bg-secondary/50'
                                    : isCompleted
                                      ? 'border-primary/30 bg-card'
                                      : 'border-border bg-muted/60 opacity-70'
                            }`}
                        >
                            <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                    isCompleted
                                        ? 'bg-emerald-600 text-white'
                                        : isCurrent
                                          ? 'bg-emerald-600 text-white ring-4 ring-emerald-100'
                                          : 'bg-muted text-muted-foreground'
                                }`}
                            >
                                {isCompleted ? (
                                    <Check className="h-4 w-4" />
                                ) : (
                                    item.step
                                )}
                            </div>

                            <div>
                                <p className="text-xs font-medium text-muted-foreground">
                                    Tahap {item.step}
                                </p>
                                <p className="text-sm font-semibold text-foreground">
                                    {item.title}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {item.description}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}