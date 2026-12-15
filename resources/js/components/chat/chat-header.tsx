interface ChatHeaderProps {
    partnerName: string;
    stage: string;
    remainingTime?: string;
}

export function ChatHeader({
    partnerName,
    stage,
    remainingTime = "Aktif",
}: ChatHeaderProps) {
    return (
        <header className="mb-5 shrink-0">
            <p className="text-xs font-bold tracking-wider text-[#125B44] uppercase">
                OBROLAN TERARAH
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1E322B]">
                {partnerName}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
                {stage} · {remainingTime}
            </p>
        </header>
    );
}
