import { Form, Head } from "@inertiajs/react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { useMemo, useState, type ReactNode } from "react";
import InputError from "@/components/input-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "@/components/ui/input-otp";
import { OTP_MAX_LENGTH } from "@/hooks/use-two-factor-auth";
import ZawjanAuthLayout from "@/layouts/auth/zawjan-auth-layout";
import { store } from "@/routes/two-factor/login";

export default function TwoFactorChallenge() {
    const [showRecoveryInput, setShowRecoveryInput] = useState<boolean>(false);
    const [code, setCode] = useState<string>("");

    const authConfigContent = useMemo<{
        title: string;
        description: string;
        toggleText: string;
    }>(() => {
        if (showRecoveryInput) {
            return {
                title: "Kode pemulihan",
                description:
                    "Harap konfirmasi akses ke akun Anda dengan memasukkan salah satu kode pemulihan darurat Anda.",
                toggleText: "masuk menggunakan kode autentikasi",
            };
        }

        return {
            title: "Kode autentikasi",
            description:
                "Masukkan kode autentikasi yang diberikan oleh aplikasi autentikator Anda.",
            toggleText: "masuk menggunakan kode pemulihan",
        };
    }, [showRecoveryInput]);

    const toggleRecoveryMode = (clearErrors: () => void): void => {
        setShowRecoveryInput(!showRecoveryInput);
        clearErrors();
        setCode("");
    };

    return (
        <>
            <Head title="Autentikasi dua faktor" />

            <h1 className="text-2xl font-bold tracking-tight text-heading">
                {authConfigContent.title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                {authConfigContent.description}
            </p>

            <Form
                {...store.form()}
                className="mt-6 flex flex-col gap-5"
                resetOnError
                onError={() => setCode("")}
                resetOnSuccess={!showRecoveryInput}
            >
                {({ errors, processing, clearErrors }) => (
                    <>
                        {showRecoveryInput ? (
                            <div className="grid gap-1.5">
                                <Input
                                    name="recovery_code"
                                    aria-label="Kode pemulihan"
                                    aria-describedby={
                                        errors.recovery_code
                                            ? "recovery-code-error"
                                            : undefined
                                    }
                                    type="text"
                                    placeholder="Masukkan kode pemulihan"
                                    autoFocus={showRecoveryInput}
                                    required
                                    aria-invalid={Boolean(errors.recovery_code)}
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError
                                    id="recovery-code-error"
                                    message={errors.recovery_code}
                                />
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center space-y-3 text-center">
                                <div className="flex w-full items-center justify-center">
                                    <InputOTP
                                        name="code"
                                        aria-label="Kode autentikasi"
                                        aria-invalid={Boolean(errors.code)}
                                        aria-describedby={
                                            errors.code
                                                ? "authentication-code-error"
                                                : undefined
                                        }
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
                                                        className="size-11 border-input bg-card text-base text-foreground"
                                                    />
                                                ),
                                            )}
                                        </InputOTPGroup>
                                    </InputOTP>
                                </div>
                                <InputError
                                    id="authentication-code-error"
                                    message={errors.code}
                                />
                            </div>
                        )}

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-11 w-full rounded-xl bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-primary focus-visible:ring-ring/40"
                            disabled={processing}
                        >
                            Lanjutkan
                        </Button>

                        <div className="text-center text-sm text-muted-foreground">
                            <span>atau Anda dapat </span>
                            <button
                                type="button"
                                className="cursor-pointer font-semibold text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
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
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
