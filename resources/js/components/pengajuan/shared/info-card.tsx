import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface InfoCardProps {
    title: string;
    description: string;
    icon?: LucideIcon;
    footer?: ReactNode;
}

export function InfoCard({
    title,
    description,
    icon: Icon,
    footer,
}: InfoCardProps) {
    return (
        <div className="rounded-2xl border border-border/80 bg-secondary/75 p-6 dark:bg-secondary/55">
            {Icon && (
                <Icon
                    className="mb-4 h-5 w-5 text-primary"
                    strokeWidth={1.8}
                    aria-hidden="true"
                />
            )}
            <p className="text-sm font-semibold text-foreground dark:text-primary">
                {title}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-foreground/85">
                {description}
            </p>
            {footer && (
                <div className="mt-4 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    {footer}
                </div>
            )}
        </div>
    );
}
