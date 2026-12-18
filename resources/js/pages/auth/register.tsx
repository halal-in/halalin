import { Form, Head } from "@inertiajs/react";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { entry } from "@/actions/App/Http/Controllers/PendampingInvitationRedemptionController";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import TextLink from "@/components/text-link";
import { Button } from "@/components/ui/button";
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

function validationMessage(input: HTMLInputElement | HTMLSelectElement): string {
    if (input instanceof HTMLInputElement && input.type === "checkbox") return "Centang pernyataan ini untuk melanjutkan.";
    if (input.validity.typeMismatch) return "Masukkan alamat email yang valid.";
    if (input.validity.badInput) return "Masukkan tanggal lahir yang valid.";
    if (input instanceof HTMLInputElement && input.validity.patternMismatch) return "Masukkan 32 karakter kode undangan.";

    const required: Record<string, string> = {
        role: "Pilih peran Anda.",
        invitation_code: "Kode undangan wajib diisi.",
        name: "Nama lengkap wajib diisi.",
        gender: "Jenis kelamin wajib diisi.",
        email: "Email wajib diisi.",
        date_of_birth: "Tanggal lahir wajib diisi.",
        password: "Kata sandi wajib diisi.",
        password_confirmation: "Konfirmasi kata sandi wajib diisi.",
    };
    return required[input.name] ?? "Lengkapi kolom ini.";
}

function errorKey(input: HTMLInputElement | HTMLSelectElement) {
    return input.name.replace(/\[([^\]]+)\]/g, ".$1");
}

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
    const fields = useRef<HTMLDivElement>(null);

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

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
                {invited ? "Daftar sebagai Pendamping" : "Buat akun Zawjan"}
            </h1>
            {invited && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Gunakan kode undangan dan email tujuan undangan. Setelah
                    mengonfirmasi email, buka kembali tautan undangan atau
                    masukkan kodenya untuk menerima.
                </p>
            )}

            {policyEntries.some(
                ([, policy]) => policy.status === "placeholder",
            ) && (
                <p className="mt-4 rounded-xl border border-warning-foreground/30 bg-warning px-4 py-3 text-sm text-warning-foreground">
                    <strong>Uji coba tim.</strong> Dokumen pendaftaran masih
                    bersifat sementara. Gunakan data uji dan alamat email yang
                    Anda kuasai.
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
                onError={() => {
                    requestAnimationFrame(() => {
                        fields.current
                            ?.querySelector<HTMLElement>(
                                '[aria-invalid="true"]',
                            )
                            ?.focus();
                    });
                }}
                disableWhileProcessing
                className="mt-6 flex flex-col gap-5"
            >
                {({ processing, errors, setError, clearErrors }) => (
                    <>
                        {registrationIssue && (
                            <p
                                role="alert"
                                className="rounded-xl border border-danger-foreground/30 bg-danger p-3 text-sm text-danger-foreground"
                            >
                                {registrationIssue}
                            </p>
                        )}
                        <div
                            ref={fields}
                            className="grid gap-6"
                            onInvalidCapture={(event) => {
                                const input = event.target;
                                if (
                                    !(input instanceof HTMLInputElement) &&
                                    !(input instanceof HTMLSelectElement)
                                ) {
                                    return;
                                }
                                event.preventDefault();
                                if (
                                    input !==
                                    event.currentTarget.querySelector(
                                        "input:invalid, select:invalid",
                                    )
                                ) {
                                    return;
                                }
                                setError(
                                    errorKey(input),
                                    validationMessage(input),
                                );
                                input.focus();
                                input.scrollIntoView({ block: "center" });
                            }}
                            onChangeCapture={(event) => {
                                const input = event.target;
                                if (
                                    !(input instanceof HTMLInputElement) &&
                                    !(input instanceof HTMLSelectElement)
                                ) {
                                    return;
                                }
                                const key = errorKey(input);
                                if (errors[key]) clearErrors(key);
                            }}
                        >
                            {invited ? (
                                <div className="grid min-w-0 gap-2">
                                    <input
                                        type="hidden"
                                        name="role"
                                        value="guardian"
                                    />
                                    <Label
                                        htmlFor="register-invitation-code"
                                        className="text-sm font-medium text-foreground"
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
                                        className="min-h-11 rounded-xl border-input bg-card px-3.5 font-mono text-sm text-foreground"
                                    />
                                    <InputError
                                        id="register-invitation-error"
                                        message={errors.invitation_code}
                                        role="alert"
                                    />
                                    <InputError
                                        message={errors.role}
                                        role="alert"
                                    />
                                </div>
                            ) : (
                                <fieldset className="grid min-w-0 gap-2">
                                    <legend className="mb-2 text-sm font-medium text-foreground">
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
                                                            ? "border-primary bg-secondary"
                                                            : "border-input bg-card hover:border-primary",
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
                                                        className="mt-0.5 size-4 shrink-0 accent-primary"
                                                    />
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-semibold text-foreground">
                                                            {option.label}
                                                        </span>
                                                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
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
                                    />
                                </fieldset>
                            )}

                            <div className="grid min-w-0 gap-2">
                                <Label
                                    htmlFor="name"
                                    className="text-sm font-medium text-foreground"
                                >
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    name="name"
                                    required
                                    autoComplete="name"
                                    placeholder="Nama lengkap Anda"
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby={
                                        errors.name
                                            ? "register-name-error"
                                            : undefined
                                    }
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError
                                    id="register-name-error"
                                    message={errors.name}
                                    role="alert"
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label
                                    htmlFor="gender"
                                    className="text-sm font-medium text-foreground"
                                >
                                    Jenis kelamin
                                </Label>
                                <div className="relative">
                                    <select
                                        id="gender"
                                        name="gender"
                                        required
                                        defaultValue=""
                                        aria-invalid={Boolean(errors.gender)}
                                        aria-describedby={
                                            errors.gender
                                                ? "register-gender-error"
                                                : undefined
                                        }
                                        className="min-h-11 w-full appearance-none rounded-xl border border-input bg-card pl-3.5 pr-10 text-base text-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none md:text-sm"
                                    >
                                        <option
                                            value=""
                                            disabled
                                            className="bg-card text-foreground/70"
                                        >
                                            Pilih jenis kelamin
                                        </option>
                                        <option
                                            value="male"
                                            className="bg-card text-foreground"
                                        >
                                            Ikhwan (Laki-laki)
                                        </option>
                                        <option
                                            value="female"
                                            className="bg-card text-foreground"
                                        >
                                            Akhwat (Perempuan)
                                        </option>
                                    </select>
                                    <ChevronDown
                                        aria-hidden="true"
                                        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                                    />
                                </div>
                                <p
                                    id="gender-hint"
                                    className="text-xs text-muted-foreground"
                                >
                                    Tidak bisa diubah setelah
                                    didaftarkan.
                                </p>
                                <InputError
                                    id="register-gender-error"
                                    message={errors.gender}
                                    role="alert"
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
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
                                    autoComplete="email"
                                    inputMode="email"
                                    placeholder="nama@contoh.id"
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={
                                        errors.email
                                            ? "register-email-error"
                                            : undefined
                                    }
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError
                                    id="register-email-error"
                                    message={errors.email}
                                    role="alert"
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label
                                    htmlFor="date_of_birth"
                                    className="text-sm font-medium text-foreground"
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
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <p
                                    id="date_of_birth-hint"
                                    className="text-xs text-muted-foreground"
                                >
                                    {invited
                                        ? "Pendamping minimal 18 tahun. Usia dikonfirmasi saat verifikasi identitas."
                                        : "Peserta minimal 19 tahun dan pendamping minimal 18 tahun. Usia dikonfirmasi saat verifikasi identitas."}
                                </p>
                                <InputError
                                    id="register-date_of_birth-error"
                                    message={errors.date_of_birth}
                                    role="alert"
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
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
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                {passwordHint && (
                                    <p
                                        id="password-hint"
                                        className="text-xs text-muted-foreground"
                                    >
                                        {passwordHint}
                                    </p>
                                )}
                                <InputError
                                    id="register-password-error"
                                    message={errors.password}
                                    role="alert"
                                />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label
                                    htmlFor="password_confirmation"
                                    className="text-sm font-medium text-foreground"
                                >
                                    Konfirmasi kata sandi
                                </Label>
                                <PasswordInput
                                    indonesian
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
                                    className="min-h-11 rounded-xl border-input bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-ring/30 md:text-sm"
                                />
                                <InputError
                                    id="register-password_confirmation-error"
                                    message={errors.password_confirmation}
                                    role="alert"
                                />
                            </div>

                            <div
                                key={policyVersions}
                                role="group"
                                aria-labelledby="registration-policies-heading"
                                className="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4"
                            >
                                <p
                                    id="registration-policies-heading"
                                    className="text-sm font-semibold text-heading"
                                >
                                    Persetujuan pendaftaran
                                </p>
                                <InputError
                                    message={errors.policies}
                                    role="alert"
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
                                            className="grid gap-2"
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
                                                <input
                                                    type="checkbox"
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
                                                    className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                                />
                                                <div className="min-w-0 text-sm leading-snug text-foreground">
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
                                                        className="font-semibold text-primary underline underline-offset-2 hover:text-heading focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                                    >
                                                        Baca dokumen
                                                    </a>
                                                </div>
                                            </div>
                                            <InputError
                                                id={id + "-error"}
                                                message={message}
                                                role="alert"
                                            />
                                        </div>
                                    );
                                })}
                            </div>

                            <Button
                                type="submit"
                                size="lg"
                                className="min-h-12 w-full rounded-xl text-base font-semibold"
                                disabled={processing}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Daftar
                            </Button>
                        </div>

                        <p className="text-center text-sm text-muted-foreground">
                            Sudah punya akun?{" "}
                            {invited ? (
                                <a
                                    href={entry.url({
                                        query: { continue: "sign-in" },
                                    })}
                                    className="font-semibold text-primary hover:underline"
                                >
                                    Masuk
                                </a>
                            ) : (
                                <TextLink
                                    href={login()}
                                    className="font-semibold text-primary no-underline hover:underline"
                                >
                                    Masuk
                                </TextLink>
                            )}
                            {invited && (
                                <a
                                    href={entry.url()}
                                    className="mt-2 block font-semibold text-primary hover:underline"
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
