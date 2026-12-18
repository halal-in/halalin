import { Form, Head, router, usePage } from "@inertiajs/react";
import { MailCheck } from "lucide-react";
import type { ReactNode } from "react";
import AccountContextBoundary, {
    useAccountContext,
} from "@/components/account-context-boundary";
import TextLink from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import ZawjanAuthLayout from "@/layouts/auth/zawjan-auth-layout";
import { logout, onboarding } from "@/routes";
import { edit } from "@/routes/profile";
import { send } from "@/routes/verification";
import type { Auth } from "@/types";

export default function VerifyEmail({ status }: { status?: string }) {
    return (
        <>
            <Head title="Konfirmasi email" />
            <AccountContextBoundary>
                <VerifyEmailForm status={status} />
            </AccountContextBoundary>
        </>
    );
}

function VerifyEmailForm({ status }: { status?: string }) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const accountContext = useAccountContext();
    const { user } = useAuth();
    const role = user?.role?.name;

    return (
        <>
            <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
                <MailCheck className="size-6" aria-hidden="true" />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-heading">
                Periksa email Anda
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Buka tautan konfirmasi untuk{" "}
                <strong className="font-semibold wrap-anywhere text-heading">
                    {auth.user.email}
                </strong>
                . Jika tautan belum diterima, Anda dapat mengirim ulang.
                Verifikasi identitas merupakan langkah terpisah.
            </p>

            {status === "verification-link-sent" && (
                <p
                    role="status"
                    className="mt-5 rounded-xl border border-primary/25 bg-secondary px-4 py-3 text-sm font-medium text-heading"
                >
                    Tautan konfirmasi baru telah dikirim.
                </p>
            )}
            {status === "verification-link-failed" && (
                <p
                    role="alert"
                    className="mt-5 rounded-xl border border-red-700/25 bg-danger px-4 py-3 text-sm font-medium text-danger-foreground"
                >
                    Tautan konfirmasi tidak dapat dikirim. Coba lagi nanti.
                </p>
            )}

            <Form
                {...send.form()}
                {...accountContext.visitOptions}
                className="mt-6"
                disableWhileProcessing
            >
                {({ processing }) => (
                    <Button
                        type="submit"
                        size="lg"
                        className="min-h-11 w-full rounded-xl bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-primary focus-visible:ring-ring/40"
                        disabled={processing}
                    >
                        {processing && <Spinner />}
                        Kirim ulang tautan konfirmasi
                    </Button>
                )}
            </Form>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4">
                {(["candidate", "guardian", "user", "wali"].includes(role ?? "")) && (
                    <TextLink
                        href={onboarding()}
                        className="inline-flex min-h-11 items-center px-2 font-semibold text-primary"
                    >
                        Lihat langkah memulai
                    </TextLink>
                )}
                <TextLink
                    href={edit()}
                    className="inline-flex min-h-11 items-center rounded-xl px-2 font-semibold text-primary no-underline hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
                >
                    Ubah alamat email
                </TextLink>
                <Form {...logout.form()} onBefore={() => router.flushAll()}>
                    {({ processing }) => (
                        <Button
                            type="submit"
                            variant="link"
                            className="min-h-11 rounded-xl px-2 font-semibold text-primary focus-visible:ring-ring/30"
                            disabled={processing}
                        >
                            Keluar
                        </Button>
                    )}
                </Form>
            </div>
        </>
    );
}

VerifyEmail.layout = (page: ReactNode) => (
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
