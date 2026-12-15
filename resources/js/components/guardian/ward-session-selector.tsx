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
                        className={`rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                            isActive
                                ? 'bg-[#125B44] text-white'
                                : 'border border-[#E1E7DF] bg-white text-[#1E322B] hover:bg-[#EAF1EC]'
                        }`}
                    >
                        {item.ward.name} ↔ {item.counterpart.name}
                    </button>
                );
            })}
        </div>
    );
}
