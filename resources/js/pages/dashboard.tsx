import { Head, Link, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    ArrowRight,
    BadgeCheck,
    CheckCircle2,
    FileText,
    IdCard,
    Lock,
    LockKeyhole,
    Mail,
    MailPlus,
    Settings,
    ShieldAlert,
    UserRound,
    UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { VisibilitySettings } from "@/features/cv/visibility-settings";
import {
    progressSteps,
    suggestedNextStep,
    testIdentityStep,
} from "@/features/onboarding/progress";
import type {
    AccountProgress,
    Step,
    StepTone,
} from "@/features/onboarding/progress";
import { workspaceLinks } from "@/features/workspace-links";
import { cn } from "@/lib/utils";
import { onboarding } from "@/routes";
import { login as adminLogin } from "@/routes/admin";
import { edit as editProfile } from "@/routes/profile";
import type { Auth } from "@/types";

const stepIcons = {
    email: Mail,
    profile: UserRound,
    identity: BadgeCheck,
    draft: FileText,
    publication: LockKeyhole,
    invitation: MailPlus,
    association: UsersRound,
    assignments: UsersRound,
};

const toneBadgeClasses: Record<StepTone, string> = {
    complete: "border-primary/20 bg-secondary text-primary",
    attention:
        "border-warning-foreground/25 bg-warning text-warning-foreground",
    active: "border-primary/20 bg-secondary/75 text-primary",
    unavailable: "border-border bg-muted text-muted-foreground",
};

function StatusGroup({
    title,
    steps,
    footnote,
}: {
    title: string;
    steps: Step[];
    footnote?: Step;
}) {
    const actionable = steps.filter((step) => step.tone !== "unavailable");
    const completed = actionable.filter((step) => step.complete).length;

    return (
        <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/35 px-5 py-3.5">
                <h3 className="font-serif text-lg font-semibold text-heading">
                    {title}
                </h3>
                {actionable.length > 0 && (
                    <span className="text-xs font-medium text-muted-foreground">
                        {completed}/{actionable.length} selesai
                    </span>
                )}
            </div>

            <ul className="divide-y divide-border">
                {steps.map((step) => {
                    const tone: StepTone =
                        step.tone ?? (step.complete ? "complete" : "active");
                    const isUnavailable = tone === "unavailable";
                    const Icon = isUnavailable
                        ? LockKeyhole
                        : step.complete
                          ? CheckCircle2
                          : stepIcons[step.id];
                    const actionLabel =
                        step.id === "draft" ? "CV Saya" : step.action?.label;

                    return (
                        <li
                            key={step.id}
                            className={cn(
                                "flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between",
                                isUnavailable && "bg-muted/20",
                            )}
                        >
                            <div className="flex min-w-0 items-start gap-3">
                                <div
                                    className={cn(
                                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                                        tone === "complete"
                                            ? "bg-secondary text-primary"
                                            : tone === "attention"
                                              ? "bg-warning text-warning-foreground"
                                              : tone === "unavailable"
                                                ? "bg-muted text-muted-foreground"
                                                : "bg-secondary/70 text-primary",
                                    )}
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4"
                                        strokeWidth={1.9}
                                    />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={cn(
                                                "text-sm font-semibold",
                                                isUnavailable
                                                    ? "text-muted-foreground"
                                                    : "text-foreground",
                                            )}
                                        >
                                            {step.title}
                                        </span>
                                        <span
                                            className={cn(
                                                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                                                toneBadgeClasses[tone],
                                            )}
                                        >
                                            {step.status}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                        {step.detail}
                                    </p>
                                </div>
                            </div>

                            {step.action && (
                                <a
                                    href={step.action.href}
                                    className="ml-9 inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-lg px-2 text-xs font-semibold text-primary transition-colors hover:bg-secondary/70 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:ml-0 sm:self-center"
                                >
                                    <span>{actionLabel}</span>
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0"
                                    />
                                </a>
                            )}
                        </li>
                    );
                })}
            </ul>

            {footnote && (
                <div className="mt-auto flex items-start gap-2.5 border-t border-border bg-muted/30 px-5 py-3.5 text-xs leading-5 text-muted-foreground">
                    <LockKeyhole
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0"
                    />
                    <p>
                        <span className="font-semibold text-foreground">
                            {footnote.title} ({footnote.status}):
                        </span>{" "}
                        {footnote.detail}
                    </p>
                </div>
            )}
        </div>
    );
}

export default function Dashboard({
    progress,
    testIdentity,
    canRestrictCv,
}: {
    testIdentity: string | null;
    progress: AccountProgress | null;
    canRestrictCv: boolean;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isVerified = Boolean(auth.user?.is_verified);
    const roleName = auth.user?.role?.name ?? progress?.role ?? null;
    const steps = progress
        ? progressSteps(progress, isVerified, testIdentity)
        : [];

    if (!progress) {
        return (
            <>
                <Head title="Dasbor" />
                <div className="max-w-xl rounded-2xl border border-border bg-card p-6 shadow-xs">
                    <h1 className="font-serif text-2xl font-semibold text-heading">
                        Dasbor
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Kelola pengaturan akun Anda atau lanjutkan ke ruang kerja
                        yang tersedia.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        {roleName === "moderator" && (
                            <Button asChild>
                                <a href={adminLogin.url()}>
                                    Masuk ke panel moderator
                                </a>
                            </Button>
                        )}
                        <Button asChild variant="outline">
                            <Link href={editProfile.url()}>
                                Pengaturan Profil
                            </Link>
                        </Button>
                    </div>
                </div>
            </>
        );
    }

    const roleLabel = roleName === "guardian" ? "Pendamping" : "Peserta";
    const isCandidate = progress.role === "candidate";
    const simulation = testIdentityStep(testIdentity);
    const identityUrl = simulation?.action?.href ?? "/verifikasi";
    const next = suggestedNextStep(progress, steps, testIdentity);

    const accountSteps = steps.filter((step) =>
        ["email", "profile", "identity"].includes(step.id),
    );
    const publicationStep = steps.find((step) => step.id === "publication");
    const activitySteps = steps.filter(
        (step) =>
            !accountSteps.includes(step) && step.id !== "publication",
    );

    const trackableSteps = steps.filter(
        (step) => step.id !== "publication" && step.tone !== "unavailable",
    );
    const completedSteps = trackableSteps.filter((step) => step.complete).length;

    const links = [
        ...workspaceLinks(progress.role),
        {
            title: "Pengaturan Profil",
            href: editProfile.url(),
            icon: Settings,
            description: "Perbarui biodata akun, email, dan keamanan sandi.",
        },
    ];
    const primaryWorkspace = links[0];

    const securityCards = [
        {
            title: simulation?.title ?? "Verifikasi Identitas (KYC)",
            href: identityUrl,
            icon: IdCard,
            badge:
                simulation?.status ??
                (isVerified ? "Terverifikasi" : "Perlu Verifikasi"),
            badgeTone: isVerified
                ? "bg-secondary text-primary border-primary/25"
                : "bg-warning text-warning-foreground border-warning-foreground/30",
            description:
                simulation?.detail ??
                "Pra-pemeriksaan AI biometrik & OCR e-KTP lokal serta perlindungan watermark otomatis.",
            cta:
                simulation?.action?.label ??
                (isVerified ? "Lihat Status KYC" : "Verifikasi Sekarang"),
        },
        {
            title: "Privasi & Kontrol Foto",
            href: "/privasi",
            icon: Lock,
            badge: "Default Privat",
            badgeTone: "bg-secondary text-primary border-primary/25",
            description:
                "Foto profil tersimpan privat; akses hanya terbuka atas izin Anda dan konfirmasi pendamping.",
            cta: "Kelola Privasi Foto",
        },
        {
            title: "Keamanan, Laporan & Blokir",
            href: "/keamanan",
            icon: ShieldAlert,
            badge: "Kontrol Penuh",
            badgeTone: "bg-muted text-muted-foreground border-border",
            description:
                "Laporkan pelanggaran adab ta’aruf beserta bukti chat E2EE dan kelola daftar blokir.",
            cta: "Buka Pusat Keamanan",
        },
    ];

    return (
        <>
            <Head title="Dasbor" />
            <div className="space-y-8 text-foreground">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="mb-1 text-sm font-semibold text-primary">
                            {roleLabel}
                        </p>
                        <h1 className="font-serif text-3xl font-semibold wrap-break-word text-heading sm:text-4xl">
                            Assalamu’alaikum, {auth.user.name}
                        </h1>
                    </div>

                    <Link
                        href={identityUrl}
                        className={cn(
                            "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                            isVerified
                                ? "border-primary/25 bg-secondary text-primary"
                                : "border-warning-foreground/30 bg-warning text-warning-foreground",
                        )}
                    >
                        {isVerified ? (
                            <>
                                <CheckCircle2 className="size-4" />
                                Identitas Terverifikasi
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="size-4" />
                                {simulation?.status ?? "Belum Verifikasi Identitas"}
                            </>
                        )}
                    </Link>
                </header>

                {/* Primary next action */}
                <section
                    className="rounded-2xl bg-feature p-5 text-white shadow-xs sm:p-7"
                    aria-labelledby="next-step"
                >
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                        <span className="rounded-full bg-white/15 px-3 py-1 text-[#f9f3d9]">
                            {next ? "Langkah berikutnya" : "Siap melanjutkan"}
                        </span>
                        {trackableSteps.length > 0 && (
                            <span className="text-white/80">
                                {completedSteps} dari {trackableSteps.length}{" "}
                                tahap selesai
                            </span>
                        )}
                    </div>

                    <h2
                        id="next-step"
                        className="mt-3 font-serif text-2xl font-semibold text-balance sm:text-3xl"
                    >
                        {next ? next.title : primaryWorkspace.title}
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85 sm:text-base">
                        {next ? next.detail : primaryWorkspace.description}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        {next?.action ? (
                            <Button
                                asChild
                                variant="secondary"
                                className="min-h-11 bg-[#f9f3d9] text-[#113e32] hover:bg-white"
                            >
                                <a href={next.action.href}>
                                    {next.id === "draft"
                                        ? "Buka CV Saya"
                                        : next.action.label}
                                    <ArrowRight aria-hidden="true" />
                                </a>
                            </Button>
                        ) : (
                            <Button
                                asChild
                                variant="secondary"
                                className="min-h-11 bg-[#f9f3d9] text-[#113e32] hover:bg-white"
                            >
                                <Link href={primaryWorkspace.href}>
                                    Buka {primaryWorkspace.title}
                                    <ArrowRight aria-hidden="true" />
                                </Link>
                            </Button>
                        )}

                        <Link
                            href={onboarding()}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            Lihat semua langkah
                        </Link>
                    </div>
                </section>

                {/* Grouped account & preparation status */}
                <section aria-labelledby="account-status" className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2
                            id="account-status"
                            className="font-serif text-xl font-semibold text-heading"
                        >
                            Status akun dan aktivitas
                        </h2>
                        <span className="text-xs text-muted-foreground">
                            Kerjakan tahap yang tersedia sesuai urutan yang
                            nyaman bagi Anda.
                        </span>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-2">
                        <StatusGroup
                            title="Akun dan identitas"
                            steps={accountSteps}
                        />
                        <StatusGroup
                            title={
                                isCandidate
                                    ? "Persiapan ta’aruf"
                                    : "Pendampingan"
                            }
                            steps={activitySteps}
                            footnote={isCandidate ? publicationStep : undefined}
                        />
                    </div>

                    {canRestrictCv && (
                        <VisibilitySettings owner={auth.user.id} />
                    )}
                </section>

                {/* Workspace links */}
                <section aria-labelledby="taaruf-workspace">
                    <h2
                        id="taaruf-workspace"
                        className="mb-3 font-serif text-xl font-semibold text-heading"
                    >
                        Ruang Ta’aruf Zawjan
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {links.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group flex items-start gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-xs transition hover:border-primary/35 hover:bg-secondary/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                >
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary ring-1 ring-border">
                                        <Icon className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="flex items-center justify-between gap-2 text-sm font-bold text-foreground group-hover:text-primary">
                                            <span>{item.title}</span>
                                            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                                        </h3>
                                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                            {item.description}
                                        </p>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* Security & Privacy Hub */}
                <section aria-labelledby="security-privacy-hub">
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <h2
                            id="security-privacy-hub"
                            className="font-serif text-xl font-semibold text-heading"
                        >
                            Keamanan &amp; Privasi Akun
                        </h2>
                        <span className="text-xs font-medium text-muted-foreground">
                            Verifikasi Identitas · Kontrol Foto · Perlindungan E2EE
                        </span>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {securityCards.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                                <Icon className="size-5" />
                                            </div>
                                            <span
                                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeTone}`}
                                            >
                                                {item.badge}
                                            </span>
                                        </div>
                                        <h3 className="mt-4 text-base font-bold text-foreground group-hover:text-primary">
                                            {item.title}
                                        </h3>
                                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                            {item.description}
                                        </p>
                                    </div>
                                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                                        {item.cta}
                                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>
            </div>
        </>
    );
}
