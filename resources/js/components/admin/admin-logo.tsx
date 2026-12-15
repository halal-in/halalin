import { cn } from '@/lib/utils';

type Props = {
    subtitle?: string | null;
    light?: boolean;
    className?: string;
};

/** Zawjan wordmark: serif name with a small-caps panel label underneath. */
export function AdminLogo({
    subtitle = 'Panel Moderator',
    light = false,
    className,
}: Props) {
    return (
        <div className={cn('leading-none', className)}>
            <p
                className={cn(
                    'font-display text-[1.75rem] font-semibold tracking-tight',
                    light ? 'text-white' : 'text-brand-deep',
                )}
            >
                Zawjan
            </p>
            {subtitle && (
                <p
                    className={cn(
                        'mt-1.5 text-[0.7rem] font-semibold tracking-[0.18em] uppercase',
                        light ? 'text-mint/80' : 'text-slate-600',
                    )}
                >
                    {subtitle}
                </p>
            )}
        </div>
    );
}
