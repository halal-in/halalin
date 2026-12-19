import type { ReactNode } from 'react';

interface PageHeaderProps {
    eyebrow: string;
    title: string;
    subtitle: string;
    action?: ReactNode;
}

export function PageHeader({
    eyebrow,
    title,
    subtitle,
    action,
}: PageHeaderProps) {
    return (
        <header className="mb-6 flex flex-col gap-4 wrap-anywhere sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                    {eyebrow}
                </p>
                <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
                    {title}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </header>
    );
}
