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
        <header className="min-w-0 flex-1 basis-64">
            <p className="text-xs font-bold tracking-wider text-primary uppercase">
                OBROLAN TERARAH
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
                {partnerName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                {stage} · {remainingTime}
            </p>
        </header>
    );
}
