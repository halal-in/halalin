import { Form, Head } from "@inertiajs/react";
import type { ReactNode } from "react";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import TextLink from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import ZawjanAuthLayout from "@/layouts/auth/zawjan-auth-layout";
import { register } from "@/routes";
import { store } from "@/routes/login";
import { request } from "@/routes/password";

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({
    status,
    canResetPassword,
    canRegister,
}: Props) {
    return (
        <>
            <Head title="Masuk" />

            <h1 className="text-2xl font-bold tracking-tight text-heading">
                Masuk ke Zawjan
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                Gunakan email dan kata sandi yang Anda daftarkan.
            </p>

            {status && (
                <div
                    role="status"
                    className="mt-5 rounded-xl border border-primary/25 bg-secondary px-4 py-3 text-sm font-medium text-heading"
                >
                    {status}
                </div>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={["password"]}
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="email"
                                    className="text-sm font-medium text-foreground"
                                >
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoFocus
                                    autoComplete="email"
                                    inputMode="email"
                                    placeholder="nama@contoh.id"
                                    aria-invalid={Boolean(errors.email)}
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="password"
                                    className="text-sm font-medium text-foreground"
                                >
                                    Kata sandi
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    autoComplete="current-password"
                                    placeholder="Kata sandi"
                                    aria-invalid={Boolean(errors.password)}
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center space-x-3">
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        className="size-4 border-input bg-card focus-visible:border-primary focus-visible:ring-ring/30 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
                                    />
                                    <Label
                                        htmlFor="remember"
                                        className="cursor-pointer text-sm font-normal text-foreground"
                                    >
                                        Ingat saya
                                    </Label>
                                </div>
                                {canResetPassword && (
                                    <TextLink
                                        href={request()}
                                        className="text-xs font-medium text-primary no-underline hover:underline"
                                    >
                                        Lupa kata sandi?
                                    </TextLink>
                                )}
                            </div>

                            <Button
                                type="submit"
                                size="lg"
                                className="mt-1 min-h-11 w-full rounded-xl bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-primary focus-visible:ring-ring/40"
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Masuk
                            </Button>
                        </div>

                        {canRegister && (
                            <p className="mt-1 text-sm text-muted-foreground">
                                Belum punya akun?{" "}
                                <TextLink
                                    href={register()}
                                    className="font-semibold text-primary no-underline hover:underline"
                                >
                                    Daftar
                                </TextLink>
                            </p>
                        )}
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = (page: ReactNode) => <ZawjanAuthLayout>{page}</ZawjanAuthLayout>;
