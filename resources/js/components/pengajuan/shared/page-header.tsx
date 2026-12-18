interface PageHeaderProps {
    eyebrow: string;
    title: string;
    subtitle: string;
}

export function PageHeader({ eyebrow, title, subtitle }: PageHeaderProps) {
    return (
        <header className="mb-6">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                {eyebrow}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold text-foreground sm:text-4xl">
                {title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
        </header>
    );
}
