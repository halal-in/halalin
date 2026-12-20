import type { GuardianInterestItem } from '@/types/guardian';

interface WardSessionSelectorProps {
    interests: GuardianInterestItem[];
    activeId: number;
    onSelect: (id: number) => void;
}

export function WardSessionSelector({
    interests,
    activeId,
    onSelect,
}: WardSessionSelectorProps) {
    if (interests.length <= 1) return null;

    return (
        <div className="mb-5 flex flex-wrap gap-2">
            {interests.map((item) => {
                const isActive = item.id === activeId;
                return (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelect(item.id)}
                        aria-pressed={isActive}
                        className={`min-h-11 max-w-full rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                            isActive
                                ? 'bg-primary text-primary-foreground'
                                : 'border border-border bg-card text-foreground hover:bg-secondary'
                        }`}
                    >
                        {item.ward.name} ↔ {item.counterpart.name}
                    </button>
                );
            })}
        </div>
    );
}
