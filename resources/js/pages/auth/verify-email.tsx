import { Form, Head, router, usePage } from '@inertiajs/react';
import { MailCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import AccountContextBoundary, {
    useAccountContext,
} from '@/components/account-context-boundary';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/hooks/use-auth';
import ZawjanAuthLayout from '@/layouts/auth/zawjan-auth-layout';
import { logout, onboarding } from '@/routes';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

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
            <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-[#E8F5EE] text-[#137547]">
                <MailCheck className="size-6" aria-hidden="true" />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                Periksa email Anda
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                Buka tautan konfirmasi untuk{' '}
                <strong className="font-semibold [overflow-wrap:anywhere] text-[#093721]">
                    {auth.user.email}
                </strong>
                . Jika tautan belum diterima, Anda dapat mengirim ulang.
                Verifikasi identitas merupakan langkah terpisah.
            </p>

            {status === 'verification-link-sent' && (
                <p
                    role="status"
                    className="mt-5 rounded-[12px] border border-[#137547]/25 bg-[#E8F5EE] px-4 py-3 text-sm font-medium text-[#093721]"
                >
                    Tautan konfirmasi baru telah dikirim.
                </p>
            )}
            {status === 'verification-link-failed' && (
                <p
                    role="alert"
                    className="mt-5 rounded-[12px] border border-red-700/25 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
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
                        className="min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
                        disabled={processing}
                    >
                        {processing && <Spinner />}
                        Kirim ulang tautan konfirmasi
                    </Button>
                )}
            </Form>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4">
                {(role === 'user' || role === 'wali') && (
                    <TextLink
                        href={onboarding()}
                        className="inline-flex min-h-11 items-center px-2 font-semibold text-[#137547]"
                    >
                        Lihat langkah memulai
                    </TextLink>
                )}
                <TextLink
                    href={edit()}
                    className="inline-flex min-h-[44px] items-center rounded-[12px] px-2 font-semibold text-[#137547] no-underline hover:underline focus-visible:ring-[3px] focus-visible:ring-[#137547]/30 focus-visible:outline-none"
                >
                    Ubah alamat email
                </TextLink>
                <Form {...logout.form()} onBefore={() => router.flushAll()}>
                    {({ processing }) => (
                        <Button
                            type="submit"
                            variant="link"
                            className="min-h-[44px] rounded-[12px] px-2 font-semibold text-[#137547] focus-visible:ring-[#137547]/30"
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
