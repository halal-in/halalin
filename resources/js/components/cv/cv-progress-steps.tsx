import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CvProgressStep = {
    id: string;
    title: string;
    requiredFilled: number;
    requiredTotal: number;
    optionalFilled: number;
    optionalTotal: number;
};

type CvProgressStepsProps = {
    steps: CvProgressStep[];
    activeId: string;
    onSelect: (id: string) => void;
};

export function CvProgressSteps({
    steps,
    activeId,
    onSelect,
}: CvProgressStepsProps) {
    return (
        <nav aria-label="Bagian CV">
            <ol className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
                {steps.map((step, index) => {
                    const isActive = step.id === activeId;
                    const isComplete =
                        step.requiredTotal > 0 &&
                        step.requiredFilled === step.requiredTotal;

                    return (
                        <li key={step.id} className="min-w-40 lg:min-w-0">
                            <button
                                type="button"
                                onClick={() => onSelect(step.id)}
                                aria-current={isActive ? 'step' : undefined}
                                className={cn(
                                    'flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                                    'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
                                    isActive
                                        ? 'border-[#125B44] bg-[#EAF1EC] text-[#0B3B2A]'
                                        : 'border-[#E1E7DF] bg-white text-foreground hover:bg-muted/60',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                                        isComplete
                                            ? 'border-emerald-600 bg-emerald-600 text-white'
                                            : isActive
                                              ? 'border-[#125B44] bg-white text-[#125B44]'
                                              : 'border-muted-foreground/30 bg-muted text-muted-foreground',
                                    )}
                                    aria-hidden="true"
                                >
                                    {isComplete ? (
                                        <Check className="size-4" />
                                    ) : (
                                        index + 1
                                    )}
                                </span>

                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate text-sm font-medium">
                                        {step.title}
                                    </span>
                                    <span className="truncate text-xs text-muted-foreground">
                                        {progressLabel(step)}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

function progressLabel(step: CvProgressStep): string {
    if (step.requiredTotal === 0) {
        return step.optionalTotal > 0 ? 'Semua opsional' : 'Tidak ada isian';
    }

    return `${step.requiredFilled}/${step.requiredTotal} wajib`;
}
