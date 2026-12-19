import { ShieldCheck } from "lucide-react";

interface WaliSidebarProps {
    waliNames: string;
    canSendMessage: boolean;
}

export function WaliSidebar({ waliNames, canSendMessage }: WaliSidebarProps) {
    return (
        <aside className="min-w-0 rounded-2xl border border-border bg-card p-5 lg:col-span-4">
            <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-heading">
                    Pendamping
                </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{waliNames || "Nama pendamping belum tersedia."}</p>
            <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
                {canSendMessage
                    ? "Anda dapat mengirim pesan di ruang ini."
                    : "Anda hanya dapat membaca pesan di ruang ini."}
            </p>
        </aside>
    );
}
