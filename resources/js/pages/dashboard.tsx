import { Head, Link, usePage } from "@inertiajs/react";
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    Handshake,
    IdCard,
    Inbox,
    LayoutGrid,
    Lock,
    MessageSquareText,
    Settings,
    ShieldAlert,
    ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VisibilitySettings } from "@/features/cv/visibility-settings";
import { progressSteps } from "@/features/onboarding/progress";
import type { AccountProgress } from "@/features/onboarding/progress";
import { chat, onboarding } from "@/routes";
import { index as directory } from "@/routes/directory";
import { portal } from "@/routes/guardian";
import { edit as editProfile } from "@/routes/profile";
import type { Auth } from "@/types";

export default function Dashboard({
    progress,
    canRestrictCv,
}: {
    progress: AccountProgress | null;
    canRestrictCv: boolean;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isVerified = Boolean(auth.user?.is_verified);
    const roleName = auth.user?.role?.name ?? progress?.role ?? null;
    const isCandidate = roleName === "candidate" || roleName === "user";
    const steps = progress ? progressSteps(progress, isVerified) : [];

    const roleLabel =
        roleName === "wali" || roleName === "guardian"
            ? "Pendamping"
            : roleName === "candidate" || roleName === "user"
              ? "Peserta"
              : "Anggota Zawjan";

    const securityCards = [
        {
            title: "Verifikasi Identitas (KYC)",
            href: "/verifikasi",
            icon: IdCard,
            badge: isVerified ? "Terverifikasi" : "Perlu Verifikasi",
            badgeTone: isVerified
                ? "bg-[#EAF1EC] text-[#125B44] border-[#125B44]/25"
                : "bg-amber-50 text-amber-800 border-amber-200",
            description:
                "Pra-pemeriksaan AI biometrik & OCR e-KTP lokal serta perlindungan watermark otomatis.",
            cta: isVerified ? "Lihat Status KYC" : "Verifikasi Sekarang",
        },
        {
            title: "Privasi & Kontrol Foto",
            href: "/privasi",
            icon: Lock,
            badge: "Default Privat",
            badgeTone: "bg-[#EAF1EC] text-[#125B44] border-[#125B44]/25",
            description:
                "Foto profil tersimpan privat; akses hanya terbuka atas izin Anda dan konfirmasi pendamping.",
            cta: "Kelola Privasi Foto",
        },
        {
            title: "Keamanan, Laporan & Blokir",
            href: "/keamanan",
            icon: ShieldAlert,
            badge: "Kontrol Penuh",
            badgeTone: "bg-slate-100 text-slate-700 border-slate-200",
            description:
                "Laporkan pelanggaran adab ta’aruf beserta bukti chat E2EE dan kelola daftar blokir.",
            cta: "Buka Pusat Keamanan",
        },
    ];

    const workspaceLinks = [
        ...(isCandidate
            ? [
                  {
                      title: "Direktori Kandidat",
                      href: directory().url,
                      icon: LayoutGrid,
                      description: "Telusuri profil calon yang memenuhi kriteria.",
                  },
                  {
                      title: "Pengajuan Ta’aruf",
                      href: "/pengajuan",
                      icon: Inbox,
                      description: "Pantau pengajuan masuk dan terkirim.",
                  },
              ]
            : []),
        {
            title: "Status Ta’aruf",
            href: "/taaruf",
            icon: Handshake,
            description: "Lihat progres 4 tahap dan persetujuan keluarga.",
        },
        {
            title: "Obrolan Ta’aruf (E2EE)",
            href: chat().url,
            icon: MessageSquareText,
            description: "Ruang komunikasi terenkripsi end-to-end 4 anggota.",
        },
        {
            title: "Portal Wali",
            href: portal().url,
            icon: ShieldCheck,
            description: "Pengawasan pendamping dan arahan ruang ta’aruf.",
        },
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
            <div className="space-y-8 text-[#1E322B]">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="mb-1 text-sm font-semibold text-[#125B44]">
                            {roleLabel}
                        </p>
                        <h1 className="font-serif text-3xl font-semibold wrap-break-word text-[#0e4d31] sm:text-4xl">
                            Assalamu’alaikum, {auth.user.name}
                        </h1>
                    </div>

                    <Link
                        href="/verifikasi"
                        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90 ${
                            isVerified
                                ? "border-[#125B44]/25 bg-[#EAF1EC] text-[#125B44]"
                                : "border-amber-200 bg-amber-50 text-amber-800"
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
                                Belum Verifikasi KYC
                            </>
                        )}
                    </Link>
                </header>

                {progress && (
                    <>
                        <section
                            className="rounded-2xl bg-[#0e4d31] p-5 text-white shadow-xs sm:p-7"
                            aria-labelledby="next-step"
                        >
                            <h2
                                id="next-step"
                                className="font-serif text-xl font-semibold"
                            >
                                Langkah memulai
                            </h2>
                            <p className="mt-2 max-w-xl text-white/85">
                                {progress.role === "wali"
                                    ? "Periksa data akun, verifikasi identitas, dan status penugasan Pendamping Anda."
                                    : "Periksa data akun, selesaikan verifikasi KYC, siapkan CV pribadi, atau kelola undangan Pendamping."}
                            </p>
                            <Button
                                asChild
                                variant="secondary"
                                className="mt-4 min-h-11 bg-white text-[#0e4d31] hover:bg-emerald-50"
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
                                className="mb-3 font-serif text-xl font-semibold text-[#0e4d31]"
                            >
                                Status akun dan aktivitas
                            </h2>
                            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {steps.map((step) => (
                                    <li key={step.title}>
                                        <Card className="h-full border-slate-200/90 py-0 shadow-xs">
                                            <CardContent className="flex h-full flex-col items-start gap-2 p-4">
                                                <h3 className="font-semibold text-[#1E322B]">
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
                                                        className="mt-auto min-h-11 px-0 text-[#125B44]"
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
                            className="font-serif text-xl font-semibold text-[#0e4d31]"
                        >
                            Keamanan &amp; Privasi Akun
                        </h2>
                        <span className="text-xs font-medium text-slate-500">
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
                                    className="group flex flex-col justify-between rounded-2xl border border-[#125B44]/15 bg-white p-5 shadow-xs transition hover:border-[#125B44]/40 hover:shadow-sm"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF1EC] text-[#125B44]">
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <span
                                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeTone}`}
                                            >
                                                {item.badge}
                                            </span>
                                        </div>
                                        <h3 className="mt-4 text-base font-bold text-[#1E322B] group-hover:text-[#125B44]">
                                            {item.title}
                                        </h3>
                                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                                            {item.description}
                                        </p>
                                    </div>
                                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#125B44]">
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
                        className="mb-3 font-serif text-xl font-semibold text-[#0e4d31]"
                    >
                        Ruang Ta’aruf Zawjan
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {workspaceLinks.map((item) => {
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-[#125B44]/35 hover:bg-[#EAF1EC]/25"
                                >
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F8F9F5] text-[#125B44] ring-1 ring-slate-200/70">
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="flex items-center justify-between gap-2 text-sm font-bold text-[#1E322B] group-hover:text-[#125B44]">
                                            <span>{item.title}</span>
                                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#125B44]" />
                                        </h3>
                                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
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
