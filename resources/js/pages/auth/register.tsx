import { Form, Head } from "@inertiajs/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { entry } from "@/actions/App/Http/Controllers/PendampingInvitationRedemptionController";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import TextLink from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import ZawjanAuthLayout from "@/layouts/auth/zawjan-auth-layout";
import { cn } from "@/lib/utils";
import { login } from "@/routes";
import { store } from "@/routes/register";

type Props = {
    invited?: boolean;
    passwordRules: string;
    policies: Record<string, { version: string; url: string; status: string }>;
};

type RegisterRole = "candidate" | "guardian";

const ROLE_OPTIONS: ReadonlyArray<{
    value: RegisterRole;
    label: string;
    hint: string;
}> = [
    {
        value: "candidate",
        label: "Peserta ta'aruf",
        hint: "Mencari calon pasangan untuk menikah (minimal usia 19 tahun).",
    },
    {
        value: "guardian",
        label: "Pendamping Ta’aruf",
        hint: "Orang dewasa terpercaya yang mendampingi peserta (minimal usia 18 tahun).",
    },
];

const POLICY_COPY: Record<string, { title: string; acknowledgement: string }> =
    {
        terms_of_service: {
            title: "Ketentuan Layanan",
            acknowledgement: "Saya menyetujui Ketentuan Layanan.",
        },
        privacy_policy: {
            title: "Pemberitahuan Privasi",
            acknowledgement: "Saya telah membaca Pemberitahuan Privasi.",
        },
        taaruf_acknowledgement: {
            title: "Pernyataan Tujuan Ta’aruf",
            acknowledgement:
                "Saya memahami tujuan ta’aruf dan menyetujui komitmen sesuai peran saya.",
        },
    };

const REQUIRED_CHARACTERS: Record<string, string> = {
    lower: "huruf kecil",
    upper: "huruf besar",
    digit: "angka",
    special: "simbol",
};

function passwordHintFor(passwordRules: string): string {
    const rules = passwordRules.split(";").map((rule) => rule.trim());
    const minimum = rules
        .find((rule) => rule.startsWith("minlength: "))
        ?.slice(11);
    const maximum = rules
        .find((rule) => rule.startsWith("maxlength: "))
        ?.slice(11);
    const characters = Object.entries(REQUIRED_CHARACTERS)
        .filter(([rule]) => rules.includes("required: " + rule))
        .map(([, label]) => label);

    return [
        minimum && "Minimal " + minimum + " karakter.",
        maximum && "Maksimal " + maximum + " karakter.",
        characters.length > 0 &&
            "Gunakan " + new Intl.ListFormat("id").format(characters) + ".",
    ]
        .filter(Boolean)
        .join(" ");
}

export default function Register({
    invited = false,
    passwordRules,
    policies,
}: Props) {
    const [role, setRole] = useState<RegisterRole>("candidate");
    const [registrationIssue, setRegistrationIssue] = useState("");
    const invitation = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!invited) return;
        const clearInvitation = () => {
            if (invitation.current) invitation.current.value = "";
        };
        window.addEventListener("pagehide", clearInvitation);
        return () => window.removeEventListener("pagehide", clearInvitation);
    }, [invited]);
    const policyEntries = Object.entries(policies);
    const policyVersions = JSON.stringify(
        policyEntries.map(([identifier, policy]) => [
            identifier,
            policy.version,
        ]),
    );
    const passwordHint = passwordHintFor(passwordRules);

    return (
        <>
            <Head title="Daftar" />

            <h1 className="text-2xl font-bold tracking-tight text-brand-deep">
                {invited ? "Daftar sebagai Pendamping" : "Buat akun Zawjan"}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
                {invited
                    ? "Gunakan kode undangan dan email tujuan undangan. Setelah mengonfirmasi email, buka kembali tautan undangan atau masukkan kodenya untuk menerima."
                    : "Zawjan memfasilitasi perkenalan dengan tujuan pernikahan bagi peserta berusia 19 tahun ke atas dan pendamping berusia 18 tahun ke atas."}
            </p>

            {policyEntries.some(([, policy]) => policy.status === "placeholder") && (
                <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                    <strong>Uji coba tim.</strong> Dokumen pendaftaran masih bersifat
                    sementara. Gunakan data uji dan alamat email yang Anda kuasai.
                </p>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={[
                    "password",
                    "password_confirmation",
                    "invitation_code",
                ]}
                onStart={invited ? () => setRegistrationIssue("") : undefined}
                onHttpException={
                    invited
                        ? (response) => {
                              if (response.status === 429) {
                                  setRegistrationIssue(
                                      "Batas percobaan pendaftaran tercapai. Coba lagi beberapa saat lagi.",
                                  );
                              } else if (response.status === 503) {
                                  setRegistrationIssue(
                                      "Pendaftaran sedang tidak tersedia. Coba lagi nanti.",
                                  );
                              } else if (response.status === 419) {
                                  setRegistrationIssue(
                                      "Sesi telah berakhir. Buka kembali halaman pendaftaran untuk melanjutkan.",
                                  );
                              } else {
                                  return;
                              }
                              return false;
                          }
                        : undefined
                }
                onNetworkError={
                    invited
                        ? () => {
                              setRegistrationIssue(
                                  "Hasil pendaftaran belum dapat dipastikan. Periksa email Anda atau coba masuk sebelum mendaftar kembali.",
                              );
                              return false;
                          }
                        : undefined
                }
                disableWhileProcessing
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        {registrationIssue && (
                            <p
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                            >
                                {registrationIssue}
                            </p>
                        )}
                        <div className="grid gap-5">
                            {invited ? (
                                <div className="grid gap-1.5">
                                    <input
                                        type="hidden"
                                        name="role"
                                        value="guardian"
                                    />
                                    <Label
                                        htmlFor="register-invitation-code"
                                        className="text-sm font-medium text-ink"
                                    >
                                        Kode undangan
                                    </Label>
                                    <Input
                                        id="register-invitation-code"
                                        ref={invitation}
                                        name="invitation_code"
                                        type="text"
                                        required
                                        autoComplete="off"
                                        spellCheck={false}
                                        pattern="[0-9a-f]{32}"
                                        title="32 karakter dari kode undangan"
                                        aria-invalid={Boolean(
                                            errors.invitation_code,
                                        )}
                                        aria-describedby={
                                            errors.invitation_code
                                                ? "register-invitation-error"
                                                : undefined
                                        }
                                        className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 font-mono text-sm text-ink"
                                    />
                                    <InputError
                                        id="register-invitation-error"
                                        message={
                                            errors.invitation_code
                                                ? "Kode undangan tidak dapat digunakan untuk email ini. Periksa kembali undangan Anda."
                                                : undefined
                                        }
                                        role="alert"
                                        className="dark:text-red-700"
                                    />
                                    <InputError
                                        message={errors.role}
                                        role="alert"
                                        className="dark:text-red-700"
                                    />
                                </div>
                            ) : (
                                <fieldset className="grid gap-2">
                                    <legend className="text-sm font-medium text-ink">
                                        Saya mendaftar sebagai
                                    </legend>
                                    <div className="grid gap-2.5 sm:grid-cols-2">
                                        {ROLE_OPTIONS.map((option) => {
                                            const selected =
                                                role === option.value;
                                            return (
                                                <label
                                                    key={option.value}
                                                    className={cn(
                                                        "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                                                        selected
                                                            ? "border-brand bg-mint"
                                                            : "border-[#CBD5E1] bg-white hover:border-[#94A3B8]",
                                                    )}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="role"
                                                        aria-invalid={Boolean(
                                                            errors.role,
                                                        )}
                                                        aria-describedby={
                                                            errors.role
                                                                ? "register-role-error"
                                                                : undefined
                                                        }
                                                        value={option.value}
                                                        checked={selected}
                                                        onChange={() =>
                                                            setRole(
                                                                option.value,
                                                            )
                                                        }
                                                        required
                                                        className="mt-0.5 size-4 shrink-0 accent-brand"
                                                    />
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-semibold text-ink">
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
                                    <InputError
                                        id="register-role-error"
                                        message={errors.role}
                                        role="alert"
                                        className="dark:text-red-700"
                                    />
                                </fieldset>
                            )}

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="name"
                                    className="text-sm font-medium text-ink"
                                >
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    name="name"
                                    required
                                    autoFocus
                                    autoComplete="name"
                                    placeholder="Nama lengkap Anda"
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby={
                                        errors.name
                                            ? "register-name-error"
                                            : undefined
                                    }
                                    className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 text-base text-ink placeholder:text-[#64748B] focus-visible:border-brand focus-visible:ring-brand/30 md:text-sm"
                                />
                                <InputError
                                    id="register-name-error"
                                    message={errors.name}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="email"
                                    className="text-sm font-medium text-ink"
                                >
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoComplete="email"
                                    inputMode="email"
                                    placeholder="nama@contoh.id"
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={
                                        errors.email
                                            ? "register-email-error"
                                            : undefined
                                    }
                                    className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 text-base text-ink placeholder:text-[#64748B] focus-visible:border-brand focus-visible:ring-brand/30 md:text-sm"
                                />
                                <InputError
                                    id="register-email-error"
                                    message={errors.email}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="date_of_birth"
                                    className="text-sm font-medium text-ink"
                                >
                                    Tanggal lahir
                                </Label>
                                <Input
                                    id="date_of_birth"
                                    type="date"
                                    name="date_of_birth"
                                    required
                                    autoComplete="bday"
                                    aria-describedby={
                                        errors.date_of_birth
                                            ? "date_of_birth-hint register-date_of_birth-error"
                                            : "date_of_birth-hint"
                                    }
                                    aria-invalid={Boolean(errors.date_of_birth)}
                                    className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 text-base text-ink placeholder:text-[#64748B] focus-visible:border-brand focus-visible:ring-brand/30 md:text-sm"
                                />
                                <p
                                    id="date_of_birth-hint"
                                    className="text-xs text-[#64748B]"
                                >
                                    {invited
                                        ? "Pendamping minimal 18 tahun. Usia dikonfirmasi saat verifikasi identitas."
                                        : "Peserta minimal 19 tahun dan pendamping minimal 18 tahun. Usia dikonfirmasi saat verifikasi identitas."}
                                </p>
                                <InputError
                                    id="register-date_of_birth-error"
                                    message={errors.date_of_birth}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="password"
                                    className="text-sm font-medium text-ink"
                                >
                                    Kata sandi
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    autoComplete="new-password"
                                    placeholder="Kata sandi"
                                    passwordrules={passwordRules}
                                    aria-describedby={
                                        [
                                            passwordHint && "password-hint",
                                            errors.password &&
                                                "register-password-error",
                                        ]
                                            .filter(Boolean)
                                            .join(" ") || undefined
                                    }
                                    aria-invalid={Boolean(errors.password)}
                                    className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 text-base text-ink placeholder:text-[#64748B] focus-visible:border-brand focus-visible:ring-brand/30 md:text-sm"
                                />
                                {passwordHint && (
                                    <p
                                        id="password-hint"
                                        className="text-xs text-[#64748B]"
                                    >
                                        {passwordHint}
                                    </p>
                                )}
                                <InputError
                                    id="register-password-error"
                                    message={errors.password}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="password_confirmation"
                                    className="text-sm font-medium text-ink"
                                >
                                    Konfirmasi kata sandi
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    required
                                    autoComplete="new-password"
                                    placeholder="Konfirmasi kata sandi"
                                    passwordrules={passwordRules}
                                    aria-invalid={Boolean(
                                        errors.password_confirmation,
                                    )}
                                    aria-describedby={
                                        errors.password_confirmation
                                            ? "register-password_confirmation-error"
                                            : undefined
                                    }
                                    className="min-h-11 rounded-xl border-[#CBD5E1] bg-white px-3.5 text-base text-ink placeholder:text-[#64748B] focus-visible:border-brand focus-visible:ring-brand/30 md:text-sm"
                                />
                                <InputError
                                    id="register-password_confirmation-error"
                                    message={errors.password_confirmation}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                            </div>

                            <fieldset
                                key={policyVersions}
                                className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5"
                            >
                                <legend className="sr-only">
                                    Persetujuan pendaftaran
                                </legend>
                                <InputError
                                    message={errors.policies}
                                    role="alert"
                                    className="dark:text-red-700"
                                />
                                {policyEntries.map(([identifier, policy]) => {
                                    const name = "policies." + identifier;
                                    const id = "policy-" + identifier;
                                    const copy = POLICY_COPY[identifier];
                                    const title = copy?.title ?? identifier;
                                    const message = errors[name + ".version"]
                                        ? "Versi dokumen telah berubah. Baca versi terbaru dan setujui kembali."
                                        : (errors[name + ".accepted"] ??
                                          errors[name]);

                                    return (
                                        <div
                                            key={identifier}
                                            className="grid gap-1"
                                        >
                                            <input
                                                type="hidden"
                                                name={
                                                    "policies[" +
                                                    identifier +
                                                    "][version]"
                                                }
                                                value={policy.version}
                                            />
                                            <div className="flex items-start gap-3">
                                                <Checkbox
                                                    id={id}
                                                    name={
                                                        "policies[" +
                                                        identifier +
                                                        "][accepted]"
                                                    }
                                                    value="1"
                                                    required
                                                    aria-invalid={Boolean(
                                                        message,
                                                    )}
                                                    aria-describedby={
                                                        message
                                                            ? id + "-error"
                                                            : undefined
                                                    }
                                                    className="mt-0.5 size-4 shrink-0 border-[#CBD5E1] bg-white focus-visible:border-brand focus-visible:ring-brand/30 data-[state=checked]:border-brand data-[state=checked]:bg-brand"
                                                />
                                                <div className="min-w-0 text-sm leading-snug text-ink">
                                                    <Label
                                                        htmlFor={id}
                                                        className="inline cursor-pointer font-normal"
                                                    >
                                                        {copy?.acknowledgement ??
                                                            "Saya menyetujui " +
                                                                title +
                                                                "."}
                                                    </Label>{" "}
                                                    <a
                                                        href={policy.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label={
                                                            "Baca " +
                                                            title +
                                                            " (tab baru)"
                                                        }
                                                        className="font-semibold text-brand underline underline-offset-2 hover:text-brand-deep focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-brand/40 focus-visible:outline-none"
                                                    >
                                                        Baca dokumen
                                                    </a>
                                                </div>
                                            </div>
                                            <InputError
                                                id={id + "-error"}
                                                message={message}
                                                role="alert"
                                                className="dark:text-red-700"
                                            />
                                        </div>
                                    );
                                })}
                            </fieldset>

                            <Button
                                type="submit"
                                size="lg"
                                className="mt-1 min-h-11 w-full rounded-xl bg-brand text-base font-semibold text-white shadow-xs hover:bg-[#0F5E39] focus-visible:border-brand-deep focus-visible:ring-brand/40"
                                disabled={processing}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Daftar
                            </Button>
                        </div>

                        <p className="mt-1 text-sm text-[#475569]">
                            Sudah punya akun?{" "}
                            {invited ? (
                                <a
                                    href={entry.url({
                                        query: { continue: "sign-in" },
                                    })}
                                    className="font-semibold text-brand hover:underline"
                                >
                                    Masuk
                                </a>
                            ) : (
                                <TextLink
                                    href={login()}
                                    className="font-semibold text-brand no-underline hover:underline"
                                >
                                    Masuk
                                </TextLink>
                            )}
                            {invited && (
                                <a
                                    href={entry.url()}
                                    className="mt-2 block font-semibold text-brand hover:underline"
                                >
                                    Kembali ke undangan
                                </a>
                            )}
                        </p>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = (page: ReactNode) => (
    <ZawjanAuthLayout>{page}</ZawjanAuthLayout>
);
