import { Form, Head, Link } from '@inertiajs/react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { useMemo, useState, type ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import { OTP_MAX_LENGTH } from '@/hooks/use-two-factor-auth';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { store } from '@/routes/two-factor/login';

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

function TwoFactorAuthLayout({ children }: { children: ReactNode }) {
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

export default function TwoFactorChallenge() {
    const [showRecoveryInput, setShowRecoveryInput] = useState<boolean>(false);
    const [code, setCode] = useState<string>('');

    const authConfigContent = useMemo<{
        title: string;
        description: string;
        toggleText: string;
    }>(() => {
        if (showRecoveryInput) {
            return {
                title: 'Kode pemulihan',
                description:
                    'Harap konfirmasi akses ke akun Anda dengan memasukkan salah satu kode pemulihan darurat Anda.',
                toggleText: 'masuk menggunakan kode autentikasi',
            };
        }

        return {
            title: 'Kode autentikasi',
            description:
                'Masukkan kode autentikasi yang diberikan oleh aplikasi autentikator Anda.',
            toggleText: 'masuk menggunakan kode pemulihan',
        };
    }, [showRecoveryInput]);

    const toggleRecoveryMode = (clearErrors: () => void): void => {
        setShowRecoveryInput(!showRecoveryInput);
        clearErrors();
        setCode('');
    };

    return (
        <>
            <Head title="Autentikasi dua faktor" />

            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                {authConfigContent.title}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                {authConfigContent.description}
            </p>

            <Form
                {...store.form()}
                className="mt-6 flex flex-col gap-5"
                resetOnError
                resetOnSuccess={!showRecoveryInput}
            >
                {({ errors, processing, clearErrors }) => (
                    <>
                        {showRecoveryInput ? (
                            <div className="grid gap-1.5">
                                <Input
                                    name="recovery_code"
                                    type="text"
                                    placeholder="Masukkan kode pemulihan"
                                    autoFocus={showRecoveryInput}
                                    required
                                    aria-invalid={Boolean(errors.recovery_code)}
                                    className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                                />
                                <InputError message={errors.recovery_code} />
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center space-y-3 text-center">
                                <div className="flex w-full items-center justify-center">
                                    <InputOTP
                                        name="code"
                                        maxLength={OTP_MAX_LENGTH}
                                        value={code}
                                        onChange={(value) => setCode(value)}
                                        disabled={processing}
                                        pattern={REGEXP_ONLY_DIGITS}
                                        autoFocus
                                    >
                                        <InputOTPGroup>
                                            {Array.from(
                                                { length: OTP_MAX_LENGTH },
                                                (_, index) => (
                                                    <InputOTPSlot
                                                        key={index}
                                                        index={index}
                                                        className="size-11 border-[#CBD5E1] bg-white text-base text-[#0F172A]"
                                                    />
                                                ),
                                            )}
                                        </InputOTPGroup>
                                    </InputOTP>
                                </div>
                                <InputError message={errors.code} />
                            </div>
                        )}

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
                            disabled={processing}
                        >
                            Lanjutkan
                        </Button>

                        <div className="text-center text-sm text-[#475569]">
                            <span>atau Anda dapat </span>
                            <button
                                type="button"
                                className="cursor-pointer font-semibold text-[#137547] hover:underline focus-visible:ring-[3px] focus-visible:ring-[#137547]/30 focus-visible:outline-none"
                                onClick={() => toggleRecoveryMode(clearErrors)}
                            >
                                {authConfigContent.toggleText}
                            </button>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

TwoFactorChallenge.layout = (page: ReactNode) => (
    <TwoFactorAuthLayout>{page}</TwoFactorAuthLayout>
);
