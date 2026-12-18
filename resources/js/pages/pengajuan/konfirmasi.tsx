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
        <div className="mx-auto w-full max-w-2xl space-y-5 text-foreground">
            <PageHeader
                eyebrow="Konfirmasi pengajuan"
                title="Ajukan ta'aruf"
                subtitle="Periksa calon dan pesan sebelum mengirim."
            />
            <div className="space-y-2 rounded-2xl border bg-card p-6">
                <h2 className="text-xl font-semibold">{candidate.displayName}</h2>
                <p>{[candidate.city, candidate.education, candidate.occupation].filter(Boolean).join(" / ")}</p>
                <Link className="underline" href={show(candidate.id)}>Kembali ke profil calon</Link>
            </div>
            {!confirmation ? (
                <div className="space-y-3 rounded-xl border bg-card p-5">
                    <p>Kedua kandidat perlu pendamping terverifikasi yang berbeda sebelum pengajuan dapat dikirim.</p>
                    <Link className="underline" href={management()}>Periksa pendamping saya</Link>
                </div>
            ) : (
                <form className="grid gap-3" onSubmit={(event) => {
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
                        className="rounded-xl border bg-card p-4"
                        value={form.data.message}
                        onChange={(event) => form.setData("message", event.target.value)}
                        placeholder="Tulis perkenalan tanpa informasi kontak."
                    />
                    <InputError message={form.errors.message} />
                    <p className="text-sm">Calon memiliki waktu {deadlineDays} hari untuk menjawab. Selama menunggu, Anda tidak dapat mengajukan ta'aruf kepada calon lain.</p>
                    <InputError message={form.errors.confirmation ?? form.errors.publication_id} />
                    <Button type="submit" disabled={form.processing}>
                        {form.processing ? "Mengirim..." : "Kirim pengajuan"}
                    </Button>
                </form>
            )}
        </div>
    );
}
