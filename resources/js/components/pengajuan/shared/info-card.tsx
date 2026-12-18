import type { LucideIcon } from 'lucide-react';

interface InfoCardProps {
    title: string;
    description: string;
    icon?: LucideIcon;
}

export function InfoCard({ title, description, icon: Icon }: InfoCardProps) {
    return (
        <div className="flex gap-3 rounded-2xl border border-border bg-secondary p-6">
            {Icon && (
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            )}
            <div>
                <p className="text-sm font-semibold text-primary">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-foreground">
                    {description}
                </p>
            </div>
        </div>
    );
}
