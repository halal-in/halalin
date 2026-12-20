import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Info,
    Lock,
    XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function ZawjanPageHeader({
    backHref,
    backLabel = 'Kembali',
    title,
    description,
    action,
    className,
}: {
    backHref?: string;
    backLabel?: string;
    title?: string;
    description?: string;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <header className={cn('space-y-2', className)}>
            {backHref && (
                <Link
                    href={backHref}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-heading"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{backLabel}</span>
                </Link>
            )}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                    <h1 className="font-serif text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
                        {title}
                    </h1>
                    {description && (
                        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {action && <div className="shrink-0">{action}</div>}
            </div>
        </header>
    );
}

export function ZawjanPrivacyNotice({
    title,
    children,
    className,
}: {
    title: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <aside
            aria-label={title}
            className={cn(
                'rounded-2xl border border-primary/20 bg-secondary/60 p-4',
                className,
            )}
        >
            <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-card text-primary ring-1 ring-ring/15">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-heading">
                        {title}
                    </p>
                    <div className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {children}
                    </div>
                </div>
            </div>
        </aside>
    );
}

export function ZawjanConsentSummary({
    items,
    className,
}: {
    items: Array<{ label: string; value: string }>;
    className?: string;
}) {
    return (
        <dl
            className={cn(
                'divide-y divide-border rounded-2xl border border-border bg-muted px-4 py-1',
                className,
            )}
        >
            {items.map((item) => (
                <div
                    key={item.label}
                    className="grid gap-1 py-2.5 text-sm sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-3"
                >
                    <dt className="font-medium text-muted-foreground">{item.label}</dt>
                    <dd className="font-medium text-foreground [overflow-wrap:anywhere]">
                        {item.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export function ZawjanCallout({
    tone = 'info',
    title,
    children,
    action,
    className,
}: {
    tone?: 'info' | 'warning' | 'danger' | 'success';
    title?: string;
    children?: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    const meta = {
        info: {
            wrapper: 'border-primary/20 bg-secondary/70 text-heading',
            iconClass: 'text-primary',
            Icon: Info,
        },
        warning: {
            wrapper: 'border-warning-foreground/30 bg-warning/70 text-warning-foreground',
            iconClass: 'text-warning-foreground',
            Icon: AlertTriangle,
        },
        danger: {
            wrapper: 'border-danger-foreground/30 bg-danger/80 text-danger-foreground',
            iconClass: 'text-danger-foreground',
            Icon: XCircle,
        },
        success: {
            wrapper: 'border-primary/30 bg-secondary/80 text-primary',
            iconClass: 'text-primary',
            Icon: CheckCircle2,
        },
    }[tone];

    const Icon = meta.Icon;

    return (
        <div
            className={cn(
                'rounded-2xl border p-4 text-sm',
                meta.wrapper,
                className,
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <Icon
                        className={cn('mt-0.5 h-4 w-4 shrink-0', meta.iconClass)}
                        aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                        {title && <p className="font-semibold">{title}</p>}
                        {children && (
                            <div
                                className={cn(
                                    'text-xs leading-relaxed sm:text-sm',
                                    title && 'mt-0.5',
                                )}
                            >
                                {children}
                            </div>
                        )}
                    </div>
                </div>
                {action && <div className="shrink-0">{action}</div>}
            </div>
        </div>
    );
}
