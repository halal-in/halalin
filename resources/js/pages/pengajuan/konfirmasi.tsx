import { Head, Link, useForm } from "@inertiajs/react";
import { toast } from "sonner";
import AccountContextBoundary, { useAccountContext } from "@/components/account-context-boundary";
import InputError from "@/components/input-error";
import { PageHeader } from "@/components/pengajuan/shared/page-header";
import { Button } from "@/components/ui/button";
import { show } from "@/routes/directory";
import { management } from "@/routes/pendamping";
import { store } from "@/routes/pengajuan";
import type { DirectoryCandidate } from "@/types/directory";

type Props = {
    candidate: DirectoryCandidate;
    confirmation: string | null;
    deadlineDays: number;
};

export default function PengajuanKonfirmasi(props: Props) {
    return (
        <AccountContextBoundary>
            <Head title="Konfirmasi pengajuan" />
            <ConfirmationForm key={props.confirmation ?? props.candidate.id} {...props} />
        </AccountContextBoundary>
    );
}

function ConfirmationForm({ candidate, confirmation, deadlineDays }: Props) {
    const context = useAccountContext();
    const form = useForm({
        publication_id: candidate.id,
        confirmation: confirmation ?? "",
        message: "",
    });

    return (
        <div className="mx-auto w-full max-w-2xl space-y-5 wrap-anywhere text-foreground">
            <PageHeader
                eyebrow="Konfirmasi pengajuan"
                title="Ajukan ta'aruf"
                subtitle="Periksa calon dan pesan sebelum mengirim."
            />
            <div className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:p-6">
                <h2 className="font-serif text-xl font-semibold text-heading">{candidate.displayName}</h2>
                <p className="text-sm text-muted-foreground">{[candidate.city, candidate.education, candidate.occupation].filter(Boolean).join(" / ")}</p>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline" href={show(candidate.id)}>Kembali ke profil calon</Link>
            </div>
            {!confirmation ? (
                <div className="space-y-2 rounded-2xl border border-warning-foreground/30 bg-warning p-4 text-sm leading-relaxed text-warning-foreground">
                    <p>Kedua kandidat perlu pendamping terverifikasi yang berbeda sebelum pengajuan dapat dikirim.</p>
                    <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline" href={management()}>Periksa pendamping saya</Link>
                </div>
            ) : (
                <form className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:p-6" onSubmit={(event) => {
                    event.preventDefault();
                    form.post(store.url(), {
                        ...context.visitOptions,
                        onSuccess: () => {
                            toast.success("Pengajuan ta'aruf berhasil dikirim.");
                        },
                        onError: (errors) => {
                            const firstError = Object.values(errors)[0];
                            toast.error(firstError ?? "Gagal mengirim pengajuan ta'aruf.");
                        },
                    });
                }}>
                    <label htmlFor="message" className="font-semibold">Pesan perkenalan (opsional)</label>
                    <textarea id="message" rows={5} maxLength={1000}
                        className="min-w-0 rounded-xl border border-input bg-background p-4 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                        value={form.data.message}
                        onChange={(event) => form.setData("message", event.target.value)}
                        placeholder="Tulis perkenalan tanpa informasi kontak."
                    />
                    <InputError message={form.errors.message} />
                    <p className="text-sm leading-relaxed text-muted-foreground">Calon memiliki waktu {deadlineDays} hari untuk menjawab. Selama menunggu, Anda tidak dapat mengajukan ta'aruf kepada calon lain.</p>
                    <InputError message={form.errors.confirmation ?? form.errors.publication_id} />
                    <Button size="touch" type="submit" disabled={form.processing}>
                        {form.processing ? "Mengirim..." : "Kirim pengajuan"}
                    </Button>
                </form>
            )}
        </div>
    );
}
