import { Form, Head } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ZawjanAuthLayout from '@/layouts/auth/zawjan-auth-layout';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Lupa kata sandi" />

            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                Lupa kata sandi
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                Masukkan email Anda untuk menerima tautan pengaturan ulang kata
                sandi.
            </p>

            {status && (
                <div
                    role="status"
                    className="mt-5 rounded-[12px] border border-[#137547]/25 bg-[#E8F5EE] px-4 py-3 text-sm font-medium text-[#093721]"
                >
                    {status}
                </div>
            )}

            <Form {...email.form()} className="mt-6 flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="email"
                                className="text-sm font-medium text-[#0F172A]"
                            >
                                Email
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="off"
                                autoFocus
                                inputMode="email"
                                placeholder="nama@contoh.id"
                                aria-invalid={Boolean(errors.email)}
                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                            />
                            <InputError message={errors.email} />
                        </div>

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
                            disabled={processing}
                            data-test="email-password-reset-link-button"
                        >
                            {processing && (
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                            )}
                            Kirim tautan atur ulang
                        </Button>

                        <p className="mt-1 text-sm text-[#475569]">
                            Atau kembali ke{' '}
                            <TextLink
                                href={login()}
                                className="font-semibold text-[#137547] no-underline hover:underline"
                            >
                                masuk
                            </TextLink>
                        </p>
                    </>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = (page: ReactNode) => (
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
