import { BrandLogo } from '@/components/brand-logo';
import { cn } from '@/lib/utils';

type Props = {
    subtitle?: string | null;
    light?: boolean;
    className?: string;
    sizeClassName?: string;
};

/** Zawjan logo with a small-caps panel label underneath. */
export function AdminLogo({
    subtitle = 'Panel Moderator',
    light = false,
    className,
    sizeClassName = 'h-9',
}: Props) {
    return (
        <div className={cn('leading-none', className)}>
            <BrandLogo
                theme={light ? 'dark' : 'light'}
                className={sizeClassName}
            />
            {subtitle && (
                <p
                    className={cn(
                        'mt-2 text-[0.7rem] font-semibold tracking-[0.18em] uppercase',
                        light ? 'text-mint/80' : 'text-slate-600',
                    )}
                >
                    {subtitle}
                </p>
            )}
        </div>
    );
}
