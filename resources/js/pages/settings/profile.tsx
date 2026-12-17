import { Head, useForm, usePage } from "@inertiajs/react";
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
import { notice } from "@/routes/verification";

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
    required_fields: (ProfileFieldName | "gender")[];
    can_edit_date_of_birth: boolean;
};

type Props = {
    profile: OwnerProfile | null;
    testIdentity: string | null;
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

function ProfileForm({ profile, testIdentity }: Props) {
    const { auth } = usePage().props;
    const accountContext = useAccountContext();
    const persisted = profileValues(profile, auth.user.email);
    const form = useForm(persisted);
    const identity = useForm({ test_gender: "" });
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
            onChange: (event: ChangeEvent<HTMLInputElement>) =>
                form.setData(name, event.target.value),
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
                }
            },
        });
    }

    return (
        <>
            <div className="space-y-6">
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
            </div>

            {testIdentity && (
                <section className="grid gap-3">
                    <Heading title="Verifikasi identitas uji" description="Simulasi untuk tim. Jangan kirim dokumen atau data identitas asli." />
                    {testIdentity === "approved" ? (
                        <p>Identitas uji disetujui moderator.</p>
                    ) : testIdentity === "pending" ? (
                        <p>Menunggu peninjauan moderator.</p>
                    ) : (
                        <form className="grid gap-2" onSubmit={(event) => {
                            event.preventDefault();
                            identity.submit(ProfileController.submitTestIdentity(), accountContext.visitOptions);
                        }}>
                            {testIdentity !== "new" && <p>Pengajuan sebelumnya belum disetujui. Silakan ajukan kembali.</p>}
                            <Label htmlFor="test_gender">Jenis kelamin untuk simulasi</Label>
                            <select id="test_gender" className="rounded-md border p-2" required
                                value={identity.data.test_gender}
                                onChange={(event) => identity.setData("test_gender", event.target.value)}>
                                <option value="">Pilih jenis kelamin</option>
                                <option value="male">Laki-laki</option>
                                <option value="female">Perempuan</option>
                            </select>
                            <InputError message={identity.errors.test_gender} />
                            {canSave && <p>Simpan perubahan profil terlebih dahulu.</p>}
                            <Button disabled={canSave || form.processing || identity.processing}>Ajukan verifikasi uji</Button>
                        </form>
                    )}
                </section>
            )}
            {profile && <DeleteUser />}
        </>
    );
}
