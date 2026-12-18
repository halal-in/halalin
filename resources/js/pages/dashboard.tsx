import { Head, Link, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    IdCard,
    Lock,
    Settings,
    ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VisibilitySettings } from "@/features/cv/visibility-settings";
import { progressSteps, testIdentityStep } from "@/features/onboarding/progress";
import type { AccountProgress } from "@/features/onboarding/progress";
import { workspaceLinks } from "@/features/workspace-links";
import { onboarding } from "@/routes";
import { login as adminLogin } from "@/routes/admin";
import { edit as editProfile } from "@/routes/profile";
import type { Auth } from "@/types";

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
    const steps = progress ? progressSteps(progress, isVerified, testIdentity) : [];

    if (!progress) {
        return (
            <>
                <Head title="Dasbor" />
                {roleName === "moderator" && (
                    <Button asChild>
                        <a href={adminLogin.url()}>Masuk ke panel moderator</a>
                    </Button>
                )}
                <Link href={editProfile.url()}>Pengaturan Profil</Link>
            </>
        );
    }

    const roleLabel = roleName === "guardian" ? "Pendamping" : "Peserta";

    const simulation = testIdentityStep(testIdentity);
    const identityUrl = simulation?.action?.href ?? "/verifikasi";
    const securityCards = [
        {
            title: simulation?.title ?? "Verifikasi Identitas (KYC)",
            href: identityUrl,
            icon: IdCard,
            badge: simulation?.status ?? (isVerified ? "Terverifikasi" : "Perlu Verifikasi"),
            badgeTone: isVerified
                ? "bg-secondary text-primary border-primary/25"
                : "bg-warning text-warning-foreground border-warning-foreground/30",
            description: simulation?.detail ??
                "Pra-pemeriksaan AI biometrik & OCR e-KTP lokal serta perlindungan watermark otomatis.",
            cta: simulation?.action?.label ?? (isVerified ? "Lihat Status KYC" : "Verifikasi Sekarang"),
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

    const links = [
        ...workspaceLinks(progress.role),
        {
            title: "Pengaturan Profil",
            href: editProfile.url(),
            icon: Settings,
            description: "Perbarui biodata akun, email, dan keamanan sandi.",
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
                        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90 ${
                            isVerified
                                ? "border-primary/25 bg-secondary text-primary"
                                : "border-warning-foreground/30 bg-warning text-warning-foreground"
                        }`}
                    >
                        {isVerified ? (
                            <>
                                <CheckCircle2 className="h-4 w-4" />
                                Identitas Terverifikasi
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="h-4 w-4" />
                                {simulation?.status ?? "Belum Verifikasi KYC"}
                            </>
                        )}
                    </Link>
                </header>

                {progress && (
                    <>
                        <section
                            className="rounded-2xl bg-feature p-5 text-white shadow-xs sm:p-7"
                            aria-labelledby="next-step"
                        >
                            <h2
                                id="next-step"
                                className="font-serif text-xl font-semibold"
                            >
                                Langkah memulai
                            </h2>
                            <p className="mt-2 max-w-xl text-white/85">
                                {simulation ? simulation.detail : progress.role === "guardian"
                                    ? "Periksa data akun, verifikasi identitas, dan status penugasan Pendamping Anda."
                                    : "Periksa data akun, selesaikan verifikasi KYC, siapkan CV pribadi, atau kelola undangan Pendamping."}
                            </p>
                            <Button
                                asChild
                                variant="secondary"
                                className="mt-4 min-h-11 bg-[#f9f3d9] text-[#113e32] hover:bg-white"
                            >
                                <Link href={onboarding()}>
                                    Lihat langkah memulai{" "}
                                    <ArrowRight aria-hidden />
                                </Link>
                            </Button>
                        </section>

                        <section aria-labelledby="account-status">
                            <h2
                                id="account-status"
                                className="mb-3 font-serif text-xl font-semibold text-heading"
                            >
                                Status akun dan aktivitas
                            </h2>
                            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {steps.map((step) => (
                                    <li key={step.title}>
                                        <Card className="h-full border-border py-0 shadow-xs">
                                            <CardContent className="flex h-full flex-col items-start gap-2 p-4">
                                                <h3 className="font-semibold text-foreground">
                                                    {step.title}
                                                </h3>
                                                <Badge
                                                    variant="secondary"
                                                    className="whitespace-normal"
                                                >
                                                    {step.status}
                                                </Badge>
                                                <p className="text-sm text-muted-foreground">
                                                    {step.detail}
                                                </p>
                                                {step.action && (
                                                    <Button
                                                        asChild
                                                        variant="link"
                                                        className="mt-auto min-h-11 px-0 text-primary"
                                                    >
                                                        <a
                                                            href={
                                                                step.action.href
                                                            }
                                                        >
                                                            {step.title ===
                                                            "CV pribadi"
                                                                ? "CV Saya"
                                                                : step.action
                                                                      .label}
                                                            <ArrowRight
                                                                aria-hidden
                                                            />
                                                        </a>
                                                    </Button>
                                                )}
                                            </CardContent>
                                        </Card>
                                    </li>
                                ))}
                            </ul>
                        </section>
                        {canRestrictCv && (
                            <VisibilitySettings owner={auth.user.id} />
                        )}
                    </>
                )}

                {/* Keamanan & Privasi Akun (BrandyKeun) */}
                <section aria-labelledby="security-privacy-hub">
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <h2
                            id="security-privacy-hub"
                            className="font-serif text-xl font-semibold text-heading"
                        >
                            Keamanan &amp; Privasi Akun
                        </h2>
                        <span className="text-xs font-medium text-muted-foreground">
                            Verifikasi KYC · Kontrol Foto · Perlindungan E2EE
                        </span>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {securityCards.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/40 hover:shadow-sm"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                                <Icon className="h-5 w-5" />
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
                                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>

                {/* Ruang Ta'aruf Zawjan */}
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
                                    className="group flex items-start gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-xs transition hover:border-primary/35 hover:bg-secondary/30"
                                >
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary ring-1 ring-border">
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="flex items-center justify-between gap-2 text-sm font-bold text-foreground group-hover:text-primary">
                                            <span>{item.title}</span>
                                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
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
            </div>
        </>
    );
}
