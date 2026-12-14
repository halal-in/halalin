import { Form, Head } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AccountContextBoundary, {
    useAccountContext,
} from '@/components/account-context-boundary';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import ZawjanAuthLayout from '@/layouts/auth/zawjan-auth-layout';
import { store } from '@/routes/password/confirm';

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
            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                Konfirmasi kata sandi
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                Ini adalah area aman aplikasi. Harap konfirmasi kata sandi Anda
                sebelum melanjutkan.
            </p>

            <Form
                {...store.form()}
                {...accountContext.visitOptions}
                resetOnSuccess={['password']}
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <div className="grid gap-5">
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="password"
                                className="text-sm font-medium text-[#0F172A]"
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
                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                            />
                            <InputError
                                message={errors.password && 'Kata sandi salah.'}
                            />
                        </div>

                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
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
