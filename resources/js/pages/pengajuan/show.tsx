import { Head, usePage } from "@inertiajs/react";
import { IncomingDetail } from "@/components/pengajuan/incoming/incoming-detail";
import { EndedStatus } from "@/components/pengajuan/sent/ended-status";
import { SentDetail } from "@/components/pengajuan/sent/sent-detail";
import type { PengajuanShowProps } from "@/types/pengajuan";

export default function PengajuanShow() {
    const { mode, interest, lastMessage } = usePage<PengajuanShowProps>().props;

    return (
        <>
            <Head title="Detail pengajuan" />

            <div className="mx-auto w-full max-w-6xl wrap-anywhere text-foreground">
                {mode === "incoming" && <IncomingDetail interest={interest} />}
                {mode === "sent" && <SentDetail interest={interest} />}
                {mode === "ended" && (
                    <EndedStatus
                        interest={interest}
                        lastMessage={lastMessage}
                    />
                )}
            </div>
        </>
    );
}
