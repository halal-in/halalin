import { Form, Head } from "@inertiajs/react";
import type { ReactNode } from "react";
import AccountContextBoundary, {
    useAccountContext,
} from "@/components/account-context-boundary";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import ZawjanAuthLayout from "@/layouts/auth/zawjan-auth-layout";
import { store } from "@/routes/password/confirm";

export default function ConfirmPassword() {
    return (
        <>
            <Head title="Konfirmasi kata sandi" />
            <AccountContextBoundary>
                <ConfirmPasswordForm />
            </AccountContextBoundary>
        </>
    );
}

function ConfirmPasswordForm() {
    const accountContext = useAccountContext();

    return (
        <>
            <h1 className="text-2xl font-bold tracking-tight text-heading">
                Konfirmasi kata sandi
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                Ini adalah area aman aplikasi. Harap konfirmasi kata sandi Anda
                sebelum melanjutkan.
            </p>

            <Form
                {...store.form()}
                {...accountContext.visitOptions}
                resetOnSuccess={["password"]}
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <div className="grid gap-5">
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="password"
                                className="text-sm font-medium text-foreground"
                            >
                                Kata sandi
                            </Label>
                            <PasswordInput
                                indonesian
                                id="password"
                                name="password"
                                placeholder="Kata sandi"
                                autoComplete="current-password"
                                autoFocus
                                aria-invalid={Boolean(errors.password)}
                                className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                            />
                            <InputError
                                message={errors.password && "Kata sandi salah."}
                            />
                        </div>

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-11 w-full rounded-xl bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-primary focus-visible:ring-ring/40"
                            disabled={processing}
                            data-test="confirm-password-button"
                        >
                            {processing && <Spinner aria-label="Memproses" />}
                            Konfirmasi kata sandi
                        </Button>
                    </div>
                )}
            </Form>
        </>
    );
}

ConfirmPassword.layout = (page: ReactNode) => (
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
