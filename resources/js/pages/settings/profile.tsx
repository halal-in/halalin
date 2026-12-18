import { Head, useForm, usePage } from "@inertiajs/react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import type { ChangeEvent, ComponentProps, FormEvent } from "react";
import ProfileController from "@/actions/App/Http/Controllers/Settings/ProfileController";
import AccountContextBoundary, {
    useAccountContext,
} from "@/components/account-context-boundary";
import DeleteUser from "@/components/delete-user";
import Heading from "@/components/heading";
import InputError from "@/components/input-error";
import TextLink from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    progressSteps,
    suggestedNextStep,
} from "@/features/onboarding/progress";
import type { AccountProgress } from "@/features/onboarding/progress";
import { onboarding } from "@/routes";
import { index as directory } from "@/routes/directory";
import { portal as guardianPortal } from "@/routes/guardian";
import { edit as editCv } from "@/routes/cv";
import { notice } from "@/routes/verification";
import type { Auth } from "@/types";

type ProfileValues = {
    name: string;
    email: string;
    date_of_birth: string;
    phone_number: string;
    location: string;
};

type ProfileFieldName = keyof ProfileValues;

type OwnerProfile = {
    name: string;
    email: string;
    role: string | null;
    date_of_birth: string | null;
    phone_number: string | null;
    location: string | null;
    gender: "male" | "female" | null;
    required_fields: (ProfileFieldName | "gender")[];
    can_edit_date_of_birth: boolean;
};

type Props = {
    profile: OwnerProfile | null;
    progress: AccountProgress | null;
    testIdentity: string | null;
};

const fieldLabels: Record<ProfileFieldName, string> = {
    name: "Nama tampilan",
    email: "Alamat email",
    date_of_birth: "Tanggal lahir",
    phone_number: "Nomor telepon",
    location: "Domisili",
};

function profileValues(
    profile: OwnerProfile | null,
    currentEmail: string,
): ProfileValues {
    return {
        name: profile?.name ?? "",
        email: profile?.email ?? currentEmail,
        date_of_birth: profile?.date_of_birth ?? "",
        phone_number: profile?.phone_number ?? "",
        location: profile?.location ?? "",
    };
}

function readOriginFromUrl(url: string): "onboarding" | null {
    const queryIndex = url.indexOf("?");
    if (queryIndex === -1) return null;
    return new URLSearchParams(url.slice(queryIndex + 1)).get("from") ===
        "onboarding"
        ? "onboarding"
        : null;
}

type ProfileFieldProps = ComponentProps<typeof Input> & {
    name: ProfileFieldName;
    label: string;
    requiredForProfile?: boolean;
    hint?: string;
    error?: string;
};

function ProfileField({
    name,
    label,
    requiredForProfile,
    hint,
    error,
    readOnly,
    ...props
}: ProfileFieldProps) {
    const hintId = name + "-hint";
    const errorId = name + "-error";
    const description =
        [hint && hintId, error && errorId].filter(Boolean).join(" ") ||
        undefined;

    return (
        <div className="grid gap-2">
            <Label htmlFor={name}>
                {label}
                {requiredForProfile && (
                    <>
                        <span aria-hidden="true">*</span>
                        <span className="sr-only">
                            {" "}
                            diperlukan untuk profil
                        </span>
                    </>
                )}
            </Label>
            <Input
                {...props}
                name={name}
                id={name}
                readOnly={readOnly}
                aria-invalid={Boolean(error)}
                aria-describedby={description}
                className={readOnly ? "w-full bg-muted/50" : "w-full"}
            />
            {hint && (
                <p id={hintId} className="text-sm text-muted-foreground">
                    {hint}
                </p>
            )}
            <InputError id={errorId} message={error} role="alert" />
        </div>
    );
}

function deriveContinuity(
    progress: AccountProgress,
    profile: OwnerProfile,
    persisted: ProfileValues,
    testIdentity: string | null,
    isVerified: boolean,
) {
    const steps = progressSteps(progress, isVerified, testIdentity);
    const next = suggestedNextStep(progress, steps, testIdentity);
    const trackable = steps.filter(
        (step) => step.id !== "publication" && step.tone !== "unavailable",
    );
    const completedCount = trackable.filter((step) => step.complete).length;
    const progressPercent =
        trackable.length > 0
            ? Math.round((completedCount / trackable.length) * 100)
            : 0;

    const missingFieldNames = profile.required_fields
        .filter((name): name is ProfileFieldName => name !== "gender")
        .filter((name) => !persisted[name].trim());
    const editableMissingLabels = missingFieldNames
        .filter(
            (name) =>
                name !== "date_of_birth" || profile.can_edit_date_of_birth,
        )
        .map((name) => fieldLabels[name]);
    const lockedBirthDateMissing =
        missingFieldNames.includes("date_of_birth") &&
        !profile.can_edit_date_of_birth;
    const missingGuidance =
        editableMissingLabels.length > 0
            ? `Masih perlu dilengkapi: ${editableMissingLabels.join(", ")}.`
            : lockedBirthDateMissing
              ? "Tanggal lahir dikunci oleh status verifikasi identitas."
              : "Lengkapi kolom wajib bertanda * lalu simpan kembali.";

    const profileDone = progress.profileComplete === true;
    const canReturnToCv =
        progress.role === "candidate" &&
        progress.privateCv !== "unavailable" &&
        Boolean(persisted.name.trim() && persisted.location.trim());

    return {
        next,
        trackableCount: trackable.length,
        completedCount,
        progressPercent,
        editableMissingLabels,
        missingGuidance,
        profileDone,
        canReturnToCv,
    };
}

function OnboardingProgressStrip({
    progress,
    profile,
    persisted,
    testIdentity,
    isVerified,
    fromOnboarding,
}: {
    progress: AccountProgress;
    profile: OwnerProfile;
    persisted: ProfileValues;
    testIdentity: string | null;
    isVerified: boolean;
    fromOnboarding: boolean;
}) {
    const {
        next,
        trackableCount,
        completedCount,
        progressPercent,
        editableMissingLabels,
        missingGuidance,
        profileDone,
    } = deriveContinuity(progress, profile, persisted, testIdentity, isVerified);

    return (
        <section
            aria-label="Progres persiapan akun"
            className="rounded-xl border border-border bg-card p-4 text-sm shadow-xs"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-heading">
                        Persiapan akun
                    </span>
                    {trackableCount > 0 && (
                        <span className="text-xs text-muted-foreground">
                            {completedCount} dari {trackableCount} tahap selesai
                        </span>
                    )}
                </div>
                <a
                    href={onboarding.url()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    {fromOnboarding
                        ? "Kembali ke langkah memulai"
                        : "Lihat semua langkah"}
                </a>
            </div>

            {trackableCount > 0 && (
                <div
                    className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                >
                    <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>
            )}

            <p className="mt-2.5 text-xs leading-5 text-muted-foreground">
                {!profileDone
                    ? editableMissingLabels.length > 0
                        ? `${missingGuidance} Simpan perubahan di bawah untuk melanjutkan.`
                        : missingGuidance
                    : next && next.id !== "profile"
                      ? `Data profil sudah lengkap. Langkah berikutnya: ${next.title}.`
                      : "Data profil sudah lengkap."}
            </p>
        </section>
    );
}

function PostSaveNextStepCard({
    progress,
    profile,
    persisted,
    testIdentity,
    isVerified,
}: {
    progress: AccountProgress;
    profile: OwnerProfile;
    persisted: ProfileValues;
    testIdentity: string | null;
    isVerified: boolean;
}) {
    const {
        next,
        trackableCount,
        completedCount,
        missingGuidance,
        profileDone,
        canReturnToCv,
    } = deriveContinuity(progress, profile, persisted, testIdentity, isVerified);

    if (profileDone) {
        const primaryAction =
            next?.action && next.id !== "profile"
                ? {
                      href: next.action.href,
                      label:
                          next.id === "draft"
                              ? "Buka CV Saya"
                              : next.action.label,
                  }
                : {
                      href:
                          progress.role === "guardian"
                              ? guardianPortal.url()
                              : directory.url(),
                      label:
                          progress.role === "guardian"
                              ? "Buka Portal Pendamping"
                              : "Buka Direktori",
                  };

        return (
            <section
                role="status"
                aria-label="Langkah berikutnya"
                className="rounded-xl border border-primary/25 bg-secondary/55 p-4 text-sm"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 font-semibold text-primary">
                        <CheckCircle2
                            aria-hidden="true"
                            className="size-4 shrink-0"
                        />
                        Data profil sudah lengkap
                    </p>
                    {trackableCount > 0 && (
                        <span className="text-xs font-medium text-muted-foreground">
                            {completedCount} dari {trackableCount} tahap selesai
                        </span>
                    )}
                </div>

                <p className="mt-2 leading-6 text-foreground">
                    {next && next.id !== "profile"
                        ? `Perubahan tersimpan. Langkah berikutnya: ${next.title}. ${next.detail}`
                        : "Perubahan tersimpan dan persiapan utama akun Anda sudah lengkap."}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                    <Button asChild size="sm">
                        <a href={primaryAction.href}>
                            {primaryAction.label}
                            <ArrowRight aria-hidden="true" />
                        </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <a href={onboarding.url()}>Lihat semua langkah</a>
                    </Button>
                    {canReturnToCv && next?.id !== "draft" && (
                        <a
                            href={editCv.url()}
                            className="inline-flex min-h-9 items-center px-2 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                        >
                            Buka CV Saya
                        </a>
                    )}
                </div>
            </section>
        );
    }

    return (
        <section
            role="status"
            aria-label="Status kelengkapan profil"
            className="rounded-xl border border-warning-foreground/25 bg-warning/75 p-4 text-sm text-warning-foreground"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                    Perubahan disimpan, data profil belum lengkap
                </p>
                {trackableCount > 0 && (
                    <span className="text-xs font-medium opacity-85">
                        {completedCount} dari {trackableCount} tahap selesai
                    </span>
                )}
            </div>
            <p className="mt-1.5 leading-6">{missingGuidance}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <a
                    href={onboarding.url()}
                    className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold underline underline-offset-4"
                >
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    Kembali ke langkah memulai
                </a>
                {canReturnToCv && (
                    <a
                        href={editCv.url()}
                        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold underline underline-offset-4"
                    >
                        Buka CV Saya
                    </a>
                )}
            </div>
        </section>
    );
}

export default function Profile(props: Props) {
    return (
        <>
            <Head title="Pengaturan profil" />
            <h1 className="sr-only">Pengaturan profil</h1>
            <AccountContextBoundary>
                <ProfileForm {...props} />
            </AccountContextBoundary>
        </>
    );
}

function ProfileForm({ profile, progress, testIdentity }: Props) {
    const page = usePage<{ auth: Auth }>();
    const { auth } = page.props;
    const accountContext = useAccountContext();
    const persisted = profileValues(profile, auth.user.email);
    const form = useForm(persisted);
    const identity = useForm({ test_gender: "" });
    const [origin] = useState<"onboarding" | null>(() =>
        readOriginFromUrl(page.url),
    );
    const [justSaved, setJustSaved] = useState(false);

    const role = profile?.role;
    const roleLabel =
        role === "candidate"
            ? "Peserta Ta’aruf"
            : role === "guardian"
              ? "Pendamping Ta’aruf"
              : null;
    const canEditBirthDate = Boolean(
        roleLabel && profile?.can_edit_date_of_birth,
    );
    const editable: ProfileFieldName[] = ["email"];

    if (profile) {
        editable.push("name");
    }
    if (roleLabel) {
        editable.push("phone_number", "location");
    }
    if (canEditBirthDate) {
        editable.push("date_of_birth");
    }

    const changes = Object.fromEntries(
        editable
            .filter((name) => form.data[name] !== persisted[name])
            .map((name) => [name, form.data[name]]),
    );
    const canSave = !form.processing && Object.keys(changes).length > 0;

    function field(name: ProfileFieldName) {
        return {
            name,
            value: form.data[name],
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
                setJustSaved(false);
                form.setData(name, event.target.value);
            },
            requiredForProfile: profile?.required_fields.includes(name),
            error: form.errors[name],
        };
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!canSave) {
            return;
        }

        form.transform(() => changes);
        form.submit(ProfileController.update(), {
            ...accountContext.visitOptions,
            preserveScroll: true,
            onSuccess: (page) => {
                if (!accountContext.isCurrent(page)) {
                    return;
                }

                const updated = (page.props as Partial<Props>).profile;

                if (updated) {
                    const saved = profileValues(updated, updated.email);
                    form.setData(saved);
                    form.setDefaults(saved);
                    setJustSaved(true);
                    toast.success("Profil berhasil diperbarui.");
                }
            },
            onError: (errors) => {
                const firstError = Object.values(errors)[0];
                toast.error(firstError ?? "Gagal memperbarui profil.");
            },
        });
    }

    const showTopProgress = Boolean(
        progress &&
            profile &&
            (origin === "onboarding" || progress.profileComplete === false),
    );

    return (
        <>
            <div className="space-y-6">
                {showTopProgress && progress && profile && (
                    <OnboardingProgressStrip
                        progress={progress}
                        profile={profile}
                        persisted={persisted}
                        testIdentity={testIdentity}
                        isVerified={Boolean(auth.user?.is_verified)}
                        fromOnboarding={origin === "onboarding"}
                    />
                )}

                <Heading
                    variant="small"
                    title={profile ? "Profil" : "Koreksi alamat email"}
                    description={
                        profile
                            ? "Perbarui informasi akun Anda."
                            : "Pastikan alamat email benar agar Anda dapat menerima tautan konfirmasi."
                    }
                />

                {roleLabel && (
                    <div className="space-y-1 text-sm text-muted-foreground">
                        <p>Peran akun: {roleLabel}</p>
                        <p>
                            Kolom bertanda * diperlukan untuk profil. Anda dapat
                            mengisinya bertahap.
                        </p>
                    </div>
                )}

                {/* The server validates changed fields, including legacy values and age. */}
                <form
                    onSubmit={submit}
                    noValidate
                    aria-busy={form.processing}
                    className="space-y-6"
                >
                    <fieldset disabled={form.processing} className="grid gap-6">
                        <legend className="sr-only">Informasi profil</legend>

                        {profile && (
                            <ProfileField
                                {...field("name")}
                                label="Nama tampilan"
                                autoComplete="name"
                                maxLength={40}
                            />
                        )}

                        <ProfileField
                            {...field("email")}
                            label="Alamat email"
                            type="email"
                            autoComplete="email"
                            maxLength={255}
                            hint="Jika alamat berubah, Anda perlu mengonfirmasi alamat yang baru."
                        />

                        {roleLabel && (
                            <>
                                <ProfileField
                                    {...field("date_of_birth")}
                                    label="Tanggal lahir"
                                    type="date"
                                    autoComplete="bday"
                                    readOnly={!canEditBirthDate}
                                    value={
                                        canEditBirthDate
                                            ? form.data.date_of_birth
                                            : persisted.date_of_birth
                                    }
                                    hint={
                                        canEditBirthDate
                                            ? undefined
                                            : "Perubahan tanggal lahir memerlukan verifikasi ulang identitas."
                                    }
                                />
                                <ProfileField
                                    {...field("phone_number")}
                                    label="Nomor telepon"
                                    type="tel"
                                    autoComplete="tel"
                                    maxLength={40}
                                    hint="Sertakan kode negara jika diperlukan, misalnya +628123456789."
                                />
                                <ProfileField
                                    {...field("location")}
                                    label="Domisili kota atau kabupaten"
                                    autoComplete="address-level2"
                                    maxLength={40}
                                />
                            </>
                        )}

                        {profile && (
                            <div className="grid gap-2">
                                <Label htmlFor="profile-gender">
                                    Jenis kelamin
                                    {profile.required_fields.includes(
                                        "gender",
                                    ) && (
                                        <>
                                            <span aria-hidden="true">*</span>
                                            <span className="sr-only">
                                                {" "}
                                                diperlukan untuk profil
                                            </span>
                                        </>
                                    )}
                                </Label>
                                <Input
                                    id="profile-gender"
                                    type="text"
                                    readOnly
                                    disabled
                                    value={
                                        profile.gender === "male"
                                            ? "Ikhwan (Laki-laki)"
                                            : profile.gender === "female"
                                              ? "Akhwat (Perempuan)"
                                              : "Belum diisi"
                                    }
                                    className="w-full bg-muted/50"
                                />
                            </div>
                        )}

                        {profile?.required_fields.includes("gender") && (
                            <p className="text-sm text-muted-foreground">
                                Jenis kelamin diperlukan untuk profil dan
                                dicatat melalui verifikasi identitas.
                            </p>
                        )}
                    </fieldset>

                    <div className="flex flex-wrap items-center gap-4">
                        <Button
                            type="submit"
                            disabled={!canSave}
                            data-test="update-profile-button"
                        >
                            {form.processing
                                ? "Menyimpan…"
                                : "Simpan perubahan"}
                        </Button>
                        {!profile && (
                            <TextLink href={notice()}>
                                Kembali ke konfirmasi email
                            </TextLink>
                        )}
                    </div>
                </form>

                {justSaved && progress && profile && (
                    <PostSaveNextStepCard
                        progress={progress}
                        profile={profile}
                        persisted={persisted}
                        testIdentity={testIdentity}
                        isVerified={Boolean(auth.user?.is_verified)}
                    />
                )}
            </div>

            {testIdentity && (
                <section className="grid gap-3">
                    <Heading
                        title="Verifikasi identitas uji"
                        description="Simulasi untuk tim. Jangan kirim dokumen atau data identitas asli."
                    />
                    {testIdentity === "approved" ? (
                        <p>Identitas uji disetujui moderator.</p>
                    ) : testIdentity === "pending" ? (
                        <p>Menunggu peninjauan moderator.</p>
                    ) : (
                        <form
                            className="grid gap-2"
                            onSubmit={(event) => {
                                event.preventDefault();
                                identity.submit(
                                    ProfileController.submitTestIdentity(),
                                    {
                                        ...accountContext.visitOptions,
                                        onSuccess: () => {
                                            toast.success("Pengajuan identitas berhasil dikirim.");
                                        },
                                        onError: (errors) => {
                                            const firstError = Object.values(errors)[0];
                                            toast.error(firstError ?? "Gagal mengirim pengajuan identitas.");
                                        },
                                    },
                                );
                            }}
                        >
                            {testIdentity !== "new" && (
                                <p>
                                    Pengajuan sebelumnya belum disetujui.
                                    Silakan ajukan kembali.
                                </p>
                            )}
                            <Label htmlFor="test_gender">
                                Jenis kelamin untuk simulasi
                            </Label>
                            <select
                                id="test_gender"
                                className="rounded-md border p-2"
                                required
                                value={identity.data.test_gender}
                                onChange={(event) =>
                                    identity.setData(
                                        "test_gender",
                                        event.target.value,
                                    )
                                }
                            >
                                <option value="">Pilih jenis kelamin</option>
                                <option value="male">Laki-laki</option>
                                <option value="female">Perempuan</option>
                            </select>
                            <InputError message={identity.errors.test_gender} />
                            {canSave && (
                                <p>
                                    Simpan perubahan profil terlebih dahulu.
                                </p>
                            )}
                            <Button
                                disabled={
                                    canSave ||
                                    form.processing ||
                                    identity.processing
                                }
                            >
                                Ajukan verifikasi uji
                            </Button>
                        </form>
                    )}
                </section>
            )}
            {profile && <DeleteUser />}
        </>
    );
}
