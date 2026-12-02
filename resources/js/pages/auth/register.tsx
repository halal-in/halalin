import { Form, Head, Link } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { home, login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

type RegisterRole = 'user' | 'wali';

const ROLE_OPTIONS: ReadonlyArray<{
    value: RegisterRole;
    label: string;
    hint: string;
}> = [
        {
            value: 'user',
            label: "Peserta ta'aruf",
            hint: 'Mencari calon pasangan untuk menikah (minimal usia 19 tahun).',
        },
        {
            value: 'wali',
            label: 'Pendamping',
            hint: 'Orang dewasa terpercaya yang mendampingi peserta (minimal usia 18 tahun).',
        },
    ];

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

function RegisterAuthLayout({ children }: { children: ReactNode }) {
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

export default function Register({ passwordRules }: Props) {
    const [role, setRole] = useState<RegisterRole>('user');

    return (
        <>
            <Head title="Daftar" />

            <h1 className="text-2xl font-bold tracking-tight text-[#093721]">
                Buat akun Zawjan
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                Zawjan memfasilitasi perkenalan dengan tujuan pernikahan bagi
                peserta berusia 19 tahun ke atas dan pendamping berusia 18 tahun
                ke atas.
            </p>

            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                                <div className="grid gap-5">
                                    <fieldset className="grid gap-2">
                                        <legend className="text-sm font-medium text-[#0F172A]">
                                            Saya mendaftar sebagai
                                        </legend>
                                        <div className="grid gap-2.5 sm:grid-cols-2">
                                            {ROLE_OPTIONS.map((option) => {
                                                const selected = role === option.value;
                                                return (
                                                    <label
                                                        key={option.value}
                                                        className={cn(
                                                            'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[12px] border p-3 transition-colors',
                                                            selected
                                                                ? 'border-[#137547] bg-[#E8F5EE]'
                                                                : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]',
                                                        )}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name="role"
                                                            value={option.value}
                                                            checked={selected}
                                                            onChange={() =>
                                                                setRole(option.value)
                                                            }
                                                            required
                                                            className="mt-0.5 size-4 shrink-0 accent-[#137547]"
                                                        />
                                                        <span className="min-w-0">
                                                            <span className="block text-sm font-semibold text-[#0F172A]">
                                                                {option.label}
                                                            </span>
                                                            <span className="mt-0.5 block text-xs leading-relaxed text-[#475569]">
                                                                {option.hint}
                                                            </span>
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                        <InputError message={errors.role} />
                                    </fieldset>

                                    <div className="grid gap-1.5">
                                        <Label
                                            htmlFor="name"
                                            className="text-sm font-medium text-[#0F172A]"
                                        >
                                            Nama lengkap
                                        </Label>
                                        <Input
                                            id="name"
                                            type="text"
                                            name="name"
                                            required
                                            autoFocus
                                            tabIndex={1}
                                            autoComplete="name"
                                            placeholder="Nama lengkap Anda"
                                            aria-invalid={Boolean(errors.name)}
                                            className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                                        />
                                        <InputError message={errors.name} />
                                    </div>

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
                                                required
                                                tabIndex={2}
                                                autoComplete="email"
                                                inputMode="email"
                                                placeholder="nama@contoh.id"
                                                aria-invalid={Boolean(errors.email)}
                                                className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                                            />
                                            <InputError message={errors.email} />
                                        </div>

                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="date_of_birth"
                                                    className="text-sm font-medium text-[#0F172A]"
                                                >
                                                    Tanggal lahir
                                                </Label>
                                                <Input
                                                    id="date_of_birth"
                                                    type="date"
                                                    name="date_of_birth"
                                                    required
                                                    tabIndex={3}
                                                    autoComplete="bday"
                                                    aria-describedby="date_of_birth-hint"
                                                    aria-invalid={Boolean(errors.date_of_birth)}
                                                    className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                                                />
                                                <p
                                                    id="date_of_birth-hint"
                                                    className="text-xs text-[#64748B]"
                                                >
                                                    Peserta minimal 19 tahun dan pendamping
                                                    minimal 18 tahun. Usia dikonfirmasi saat
                                                    verifikasi identitas.
                                                </p>
                                                <InputError message={errors.date_of_birth} />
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
                                                    required
                                                    tabIndex={4}
                                                    autoComplete="new-password"
                                                    placeholder="Kata sandi"
                                                    passwordrules={passwordRules}
                                                    aria-describedby="password-hint"
                                                    aria-invalid={Boolean(errors.password)}
                                                    className="min-h-[44px] rounded-[12px] border-[#CBD5E1] bg-white px-3.5 text-base text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 md:text-sm"
                                                />
                                                <p
                                                    id="password-hint"
                                                    className="text-xs text-[#64748B]"
                                                >
                                                    Minimal 8 karakter.
                                                </p>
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
                                                            required
                                                            tabIndex={5}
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

                                                    <fieldset className="flex flex-col gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-3.5">
                                                        <legend className="sr-only">
                                                            Persetujuan pendaftaran
                                                        </legend>

                                                        <div className="grid gap-1">
                                                            <div className="flex items-start space-x-3">
                                                                <Checkbox
                                                                    id="accept_purpose"
                                                                    name="accept_purpose"
                                                                    required
                                                                    tabIndex={6}
                                                                    aria-invalid={Boolean(
                                                                        errors.accept_purpose,
                                                                    )}
                                                                    className="mt-0.5 size-4 shrink-0 border-[#CBD5E1] bg-white focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 data-[state=checked]:border-[#137547] data-[state=checked]:bg-[#137547]"
                                                                />
                                                                <Label
                                                                    htmlFor="accept_purpose"
                                                                    className="cursor-pointer text-sm leading-snug font-normal text-[#0F172A]"
                                                                >
                                                                    Saya memahami bahwa Zawjan
                                                                    memfasilitasi perkenalan dengan
                                                                    tujuan pernikahan (ta&apos;aruf),
                                                                    bukan kencan biasa.
                                                                </Label>
                                                            </div>
                                                            <InputError
                                                                message={errors.accept_purpose}
                                                            />
                                                        </div>

                                                        <div className="grid gap-1">
                                                            <div className="flex items-start space-x-3">
                                                                <Checkbox
                                                                    id="accept_terms"
                                                                    name="accept_terms"
                                                                    required
                                                                    tabIndex={7}
                                                                    aria-invalid={Boolean(
                                                                        errors.accept_terms,
                                                                    )}
                                                                    className="mt-0.5 size-4 shrink-0 border-[#CBD5E1] bg-white focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 data-[state=checked]:border-[#137547] data-[state=checked]:bg-[#137547]"
                                                                />
                                                                <Label
                                                                    htmlFor="accept_terms"
                                                                    className="cursor-pointer text-sm leading-snug font-normal text-[#0F172A]"
                                                                >
                                                                    <span>
                                                                        Saya telah membaca dan
                                                                        menyetujui{' '}
                                                                        <a
                                                                            href="#ketentuan-layanan"
                                                                            className="font-semibold text-[#137547] underline underline-offset-2 hover:text-[#093721]"
                                                                        >
                                                                            Ketentuan Layanan
                                                                        </a>
                                                                        .
                                                                    </span>
                                                                </Label>
                                                            </div>
                                                            <InputError message={errors.accept_terms} />
                                                        </div>

                                                        <div className="grid gap-1">
                                                            <div className="flex items-start space-x-3">
                                                                <Checkbox
                                                                    id="accept_privacy"
                                                                    name="accept_privacy"
                                                                    required
                                                                    tabIndex={8}
                                                                    aria-invalid={Boolean(
                                                                        errors.accept_privacy,
                                                                    )}
                                                                    className="mt-0.5 size-4 shrink-0 border-[#CBD5E1] bg-white focus-visible:border-[#137547] focus-visible:ring-[#137547]/30 data-[state=checked]:border-[#137547] data-[state=checked]:bg-[#137547]"
                                                                />
                                                                <Label
                                                                    htmlFor="accept_privacy"
                                                                    className="cursor-pointer text-sm leading-snug font-normal text-[#0F172A]"
                                                                >
                                                                    <span>
                                                                        Saya telah membaca dan
                                                                        menyetujui{' '}
                                                                        <a
                                                                            href="#kebijakan-privasi"
                                                                            className="font-semibold text-[#137547] underline underline-offset-2 hover:text-[#093721]"
                                                                        >
                                                                            Kebijakan Privasi
                                                                        </a>
                                                                        .
                                                                    </span>
                                                                </Label>
                                                            </div>
                                                            <InputError
                                                                message={errors.accept_privacy}
                                                            />
                                                        </div>
                                                    </fieldset>

                                                    <Button
                                                        type="submit"
                                                        size="lg"
                                                        className="mt-1 min-h-[44px] w-full rounded-[12px] bg-[#137547] text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-[#093721] focus-visible:ring-[#137547]/40"
                                                        tabIndex={9}
                                                        disabled={processing}
                                                        data-test="register-user-button"
                                                    >
                                                        {processing && <Spinner />}
                                                        Daftar
                                                    </Button>
                                            </div>

                                                    <p className="mt-1 text-sm text-[#475569]">
                                                        Sudah punya akun?{' '}
                                                        <TextLink
                                                            href={login()}
                                                            tabIndex={10}
                                                            className="font-semibold text-[#137547] no-underline hover:underline"
                                                        >
                                                            Masuk
                                                        </TextLink>
                                                </p>
                                            </>
                )}
                                        </Form>
                                    </>
                                    );
}

Register.layout = (page: ReactNode) => (
                                    <RegisterAuthLayout>{page}</RegisterAuthLayout>
                                    );
