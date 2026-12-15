import type { LucideProps } from 'lucide-react';
import { ImageIcon, Inbox, UserRound } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/*
| Small shared pieces of the Zawjan moderator panel. Photos are placeholders
| (initials / icon + label) until real uploads come from storage.
*/

export function Card({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            className={cn(
                'rounded-2xl border border-slate-200/80 bg-white shadow-xs',
                className,
            )}
        >
            {children}
        </section>
    );
}

export function PageHeader({
    eyebrow,
    eyebrowIcon: EyebrowIcon,
    title,
    badge,
    description,
    actions,
}: {
    eyebrow?: string;
    eyebrowIcon?: ComponentType<LucideProps>;
    title: string;
    badge?: string;
    description: string;
    actions?: ReactNode;
}) {
    return (
        <Card className="flex items-start justify-between gap-8 px-7 py-6">
            <div className="max-w-2xl min-w-0">
                {eyebrow && (
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-[0.1em] text-brand uppercase">
                        {EyebrowIcon ? (
                            <EyebrowIcon className="size-4" strokeWidth={2} />
                        ) : (
                            <span className="size-1.5 rounded-full bg-brand-deep" />
                        )}
                        {eyebrow}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-[2rem] leading-tight font-semibold text-brand-deep">
                        {title}
                    </h2>
                    {badge && (
                        <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-medium text-brand-deep">
                            {badge}
                        </span>
                    )}
                </div>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-slate-600">
                    {description}
                </p>
            </div>
            {actions && (
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5">
                    {actions}
                </div>
            )}
        </Card>
    );
}

const buttonVariants = {
    primary:
        'bg-brand-deep text-white hover:bg-brand disabled:bg-slate-300 disabled:text-white',
    secondary:
        'border border-slate-200 bg-porcelain text-slate-800 hover:bg-white hover:border-slate-300 disabled:opacity-50 disabled:hover:bg-porcelain',
    outline:
        'border border-slate-200 bg-white text-slate-800 hover:bg-porcelain disabled:opacity-50 disabled:hover:bg-white',
    danger: 'bg-red-700 text-white hover:bg-red-800 disabled:bg-red-300',
    'danger-soft':
        'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
    sand: 'bg-sand text-sand-ink hover:bg-[#ebdfcd]',
    ghost: 'text-brand-deep hover:bg-mint',
};

export function AdminButton({
    variant = 'outline',
    icon: Icon,
    className,
    children,
    ...props
}: {
    variant?: keyof typeof buttonVariants;
    icon?: ComponentType<LucideProps>;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button
            type="button"
            className={cn(
                'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed',
                buttonVariants[variant],
                className,
            )}
            {...props}
        >
            {Icon && <Icon className="size-4" strokeWidth={2} />}
            {children}
        </button>
    );
}

export function AvatarPlaceholder({
    initials,
    size = 'md',
    tone = 'mint',
    className,
}: {
    initials?: string | null;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    tone?: 'mint' | 'sand' | 'red' | 'slate';
    className?: string;
}) {
    const sizes = {
        sm: 'size-8 text-xs',
        md: 'size-11 text-sm',
        lg: 'size-14 text-base',
        xl: 'size-20 text-xl',
    };
    const tones = {
        mint: 'bg-mint text-brand-deep',
        sand: 'bg-sand text-sand-ink',
        red: 'bg-red-50 text-red-600',
        slate: 'bg-slate-100 text-slate-500',
    };

    return (
        <span
            aria-hidden="true"
            className={cn(
                'grid shrink-0 place-items-center rounded-full font-semibold',
                sizes[size],
                tones[tone],
                className,
            )}
        >
            {initials ? (
                initials
            ) : (
                <UserRound className="size-1/2" strokeWidth={1.75} />
            )}
        </span>
    );
}

/** Stand-in for an uploaded image (KTP, selfie, evidence screenshot). */
export function ImagePlaceholder({
    label,
    hint,
    icon: Icon = ImageIcon,
    className,
}: {
    label: string;
    hint?: string;
    icon?: ComponentType<LucideProps>;
    className?: string;
}) {
    return (
        <div
            role="img"
            aria-label={`${label} (pratinjau belum tersedia)`}
            className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[repeating-linear-gradient(45deg,#f8fafc_0,#f8fafc_10px,#f1f5f9_10px,#f1f5f9_20px)] p-4 text-center',
                className,
            )}
        >
            <span className="grid size-11 place-items-center rounded-xl bg-white text-slate-400 shadow-xs">
                <Icon className="size-6" strokeWidth={1.5} />
            </span>
            <p className="text-sm font-medium text-slate-600">{label}</p>
            {hint && <p className="text-xs text-slate-400">{hint}</p>}
        </div>
    );
}

export function EmptyState({
    title,
    description,
    icon: Icon = Inbox,
    action,
}: {
    title: string;
    description: string;
    icon?: ComponentType<LucideProps>;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-mint text-brand">
                <Icon className="size-6" strokeWidth={1.75} />
            </span>
            <p className="mt-3 font-semibold text-slate-800">{title}</p>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
                {description}
            </p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function SectionLabel({ children }: { children: ReactNode }) {
    return (
        <p className="text-xs font-semibold tracking-[0.08em] text-slate-600 uppercase">
            {children}
        </p>
    );
}
