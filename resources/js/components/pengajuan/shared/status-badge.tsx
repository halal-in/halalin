import type { LucideIcon } from 'lucide-react';

export type StatusBadgeTone = 'waiting' | 'success' | 'danger' | 'neutral';

interface StatusBadgeProps {
    label: string;
    tone: StatusBadgeTone;
    icon?: LucideIcon;
}

const toneClasses: Record<StatusBadgeTone, string> = {
    waiting: 'bg-warning text-warning-foreground',
    success: 'bg-secondary text-secondary-foreground',
    danger: 'bg-danger text-danger-foreground',
    neutral: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ label, tone, icon: Icon }: StatusBadgeProps) {
    return (
        <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}
        >
            {Icon && (
                <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{label}</span>
        </span>
    );
}
