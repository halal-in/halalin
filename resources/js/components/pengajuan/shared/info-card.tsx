import type { LucideIcon } from 'lucide-react';

interface InfoCardProps {
    title: string;
    description: string;
    icon?: LucideIcon;
}

export function InfoCard({ title, description, icon: Icon }: InfoCardProps) {
    return (
        <div className="flex gap-3 rounded-2xl border border-[#D8E5DC] bg-[#EAF1EC] p-6">
            {Icon && (
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#125B44]" />
            )}
            <div>
                <p className="text-sm font-semibold text-[#125B44]">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#1E322B]">
                    {description}
                </p>
            </div>
        </div>
    );
}
