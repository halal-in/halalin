import type { LucideProps } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const badgeTones = {
    mint: 'bg-mint text-brand-deep',
    green: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    red: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    sand: 'bg-sand text-sand-ink',
    neutral: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    deep: 'bg-brand-deep text-white',
    // Report urgency
    kritis: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    tinggi: 'bg-amber-50 text-honor ring-1 ring-amber-200',
    sedang: 'bg-amber-50 text-amber-800',
    rendah: 'bg-slate-100 text-slate-600',
};

type Props = {
    tone?: keyof typeof badgeTones;
    dot?: boolean;
    icon?: ComponentType<LucideProps>;
    className?: string;
    children: ReactNode;
};

export function AdminBadge({
    tone = 'mint',
    dot = false,
    icon: Icon,
    className,
    children,
}: Props) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                badgeTones[tone],
                className,
            )}
        >
            {dot && <span className="size-1.5 rounded-full bg-current" />}
            {Icon && <Icon className="size-3.5" strokeWidth={2} />}
            {children}
        </span>
    );
}
