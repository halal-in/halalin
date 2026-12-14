import { Form, Head } from '@inertiajs/react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import ZawjanAuthLayout from '@/layouts/auth/zawjan-auth-layout';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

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
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
