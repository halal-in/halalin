import { Form, Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

function ZawjanWordmark({
    className,
    inverse = false,
}: {
    className?: string;
    inverse?: boolean;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight',
                inverse ? 'text-white' : 'text-[#093721]',
                className,
            )}
        >
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
                <rect
                    width="32"
                    height="32"
                    rx="8"
                    fill="currentColor"
                    className={inverse ? 'text-white/15' : 'text-[#137547]'}
                />
                <path
                    d="M10 10h12L10 22h12"
                    stroke="#fff"
                    strokeWidth="2.6"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
            Zawjan
        </span>
    );
}

function ResetPasswordAuthLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
            <div className="mx-auto grid min-h-dvh max-w-6xl lg:grid-cols-2">
                <div className="hidden flex-col justify-between bg-[#093721] p-10 text-white lg:flex">
                    <Link
                        href={home()}
                        className="inline-flex w-fit items-center rounded-[12px] focus-visible:ring-[3px] focus-visible:ring-white/40 focus-visible:outline-none"
                    >
                        <ZawjanWordmark inverse />
                    </Link>
                    <div>
                        <p className="font-serif text-4xl leading-tight text-white">
                            Saling mengenal, dengan tenang.
                        </p>
                        <p className="mt-3 text-white/75">
                            Hangat · Terjaga · Terarah
                        </p>
                    </div>
                    <p className="text-sm text-white/60">
                        Zawjan tidak melangsungkan akad nikah dan bukan layanan
                        KUA.
                    </p>
                </div>

                <main
                    id="main"
                    className="flex flex-col px-4 py-8 sm:px-8 lg:justify-center lg:px-14"
                >
                    <Link
                        href={home()}
                        className="mb-8 inline-flex w-fit items-center rounded-[12px] focus-visible:ring-[3px] focus-visible:ring-[#137547]/40 focus-visible:outline-none lg:hidden"
                    >
                        <ZawjanWordmark />
                    </Link>
                    <div className="mx-auto w-full max-w-md">{children}</div>
                </main>
            </div>
        </div>
    );
}

export default function ResetPassword({ token, email, passwordRules }: Props) {
    return (
        <>
            <Head title="Atur ulang kata sandi" />

            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                Atur ulang kata sandi
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                Silakan masukkan kata sandi baru Anda di bawah ini.
            </p>

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <div className="grid gap-5">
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
                                autoComplete="email"
                                value={email}
                                readOnly
                                aria-invalid={Boolean(errors.email)}
                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-slate-50 px-3.5 text-base text-[#475569] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                            />
                            <InputError message={errors.email} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="password"
                                className="text-sm font-medium text-[#0F172A]"
                            >
                                Kata sandi
                            </Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                autoComplete="new-password"
                                autoFocus
                                placeholder="Kata sandi"
                                passwordrules={passwordRules}
                                aria-invalid={Boolean(errors.password)}
                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="password_confirmation"
                                className="text-sm font-medium text-[#0F172A]"
                            >
                                Konfirmasi kata sandi
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                autoComplete="new-password"
                                placeholder="Konfirmasi kata sandi"
                                passwordrules={passwordRules}
                                aria-invalid={Boolean(
                                    errors.password_confirmation,
                                )}
                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                            />
                            <InputError
                                message={errors.password_confirmation}
                            />
                        </div>

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
                            disabled={processing}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            Atur ulang kata sandi
                        </Button>
                    </div>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = (page: ReactNode) => (
    <ResetPasswordAuthLayout>{page}</ResetPasswordAuthLayout>
);
