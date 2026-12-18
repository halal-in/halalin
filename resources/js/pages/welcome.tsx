import { Head, Link, usePage } from "@inertiajs/react";
import {
    CheckCircle2,
    Eye,
    FileLock2,
    HeartHandshake,
    MinusCircle,
    ShieldCheck,
    UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { dashboard, home, login, register } from "@/routes";

type Props = {
    canRegister?: boolean;
};

const PROCESS_STEPS = [
    {
        title: "Verifikasi & Biodata",
        body: "Peserta berusia 19 tahun ke atas melengkapi biodata CV ta'aruf dan menyelesaikan verifikasi identitas sebelum membuka katalog.",
        icon: ShieldCheck,
    },
    {
        title: "Undang Pendamping",
        body: "Setiap peserta menominasikan pendamping dewasa (18+) yang terverifikasi secara mandiri sebelum perkenalan dimulai.",
        icon: UserCheck,
    },
    {
        title: "Pengajuan Eksklusif",
        body: "Satu pengajuan aktif pada satu waktu. Perkenalan berlanjut setelah kedua peserta menerima dan kedua pendamping menyetujui.",
        icon: HeartHandshake,
    },
    {
        title: "Ruang Terawasi",
        body: "Komunikasi berlangsung di ruang empat anggota bersama kedua pendamping, dengan kontrol izin foto dan opsi berhenti kapan saja.",
        icon: Eye,
    },
] as const;

const PRIVACY_ITEMS = [
    {
        title: "Foto Terlindungi Secara Default",
        body: "Foto kandidat tidak terbuka otomatis. Pemilik foto memberikan izin kepada penerima tertentu dengan konfirmasi pendamping, dan dapat mencabut akses tampilan berikutnya.",
        icon: FileLock2,
    },
    {
        title: "Satu Perkenalan dalam Satu Waktu",
        body: "Tidak ada mekanisme geser tanpa arah atau obrolan paralel. Fokus diberikan pada satu pengajuan ta’aruf yang saling disetujui.",
        icon: Eye,
    },
    {
        title: "Kontrol Keselamatan Sepihak",
        body: "Peserta dapat menghentikan ta’aruf, memblokir, atau mengajukan laporan kapan saja tanpa memerlukan persetujuan pihak lawan maupun pendamping.",
        icon: ShieldCheck,
    },
] as const;

const VERIFICATION_CHECKS = [
    "Konfirmasi kepemilikan alamat email akun",
    "Pemeriksaan identitas dan batas usia minimal (19+ peserta, 18+ pendamping)",
    "Persetujuan eksplisit tujuan ta'aruf, ketentuan layanan, dan kebijakan privasi",
] as const;

const VERIFICATION_LIMITS = [
    "Status perkawinan atau catatan sipil (merupakan pernyataan mandiri pengguna)",
    "Hubungan darah atau keabsahan status wali nikah secara hukum",
    "Kesungguhan niat, kecocokan pribadi, atau jaminan hasil pernikahan",
] as const;

const FAQ_ITEMS = [
    {
        q: "Siapa yang dapat mendaftar di Zawjan?",
        a: "Peserta ta’aruf dapat mendaftar mulai usia 19 tahun, sedangkan pendamping dapat mendaftar atau diundang mulai usia 18 tahun. Setiap akun hanya memiliki satu peran.",
    },
    {
        q: "Apa perbedaan konfirmasi email dan verifikasi identitas?",
        a: "Konfirmasi email memastikan alamat email aktif milik pengguna. Verifikasi identitas memeriksa kecocokan identitas dan usia sebelum peserta dapat melihat katalog atau mengajukan ta’aruf.",
    },
    {
        q: "Apakah Zawjan melangsungkan akad nikah atau layanan KUA?",
        a: "Tidak. Zawjan memfasilitasi proses perkenalan awal (ta’aruf) secara terstruktur, dan bukan layanan KUA maupun penyelenggara akad nikah.",
    },
] as const;

function ZawjanWordmark({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight text-heading",
                className,
            )}
        >
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
                <rect
                    width="32"
                    height="32"
                    rx="8"
                    fill="currentColor"
                    className="text-brand"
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

const sectionLinks = [
    { href: "#proses", label: "Proses" },
    { href: "#privasi", label: "Privasi" },
    { href: "#faq", label: "Tanya Jawab" },
];

function SectionNav({ className }: { className: string }) {
    return (
        <nav aria-label="Navigasi publik" className={className}>
            {sectionLinks.map(({ href, label }) => (
                <a
                    key={href}
                    href={href}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-heading focus-visible:outline-2 focus-visible:outline-ring"
                >
                    {label}
                </a>
            ))}
        </nav>
    );
}

export default function Welcome({ canRegister = true }: Props) {
    const { auth } = usePage().props;
    const isAuthenticated = Boolean(auth.user);

    return (
        <>
            <Head title="Zawjan — Saling mengenal, dengan tenang" />

            <div data-welcome className="min-h-dvh bg-background text-foreground">
                <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-xs">
                    <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-2 sm:px-6 md:gap-8 md:py-3 lg:gap-10 lg:px-8">
                        <Link
                            href={home()}
                            className="inline-flex min-h-11 items-center rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                        >
                            <ZawjanWordmark />
                        </Link>

                        <SectionNav className="hidden items-center md:flex lg:gap-1" />

                        <div className="ml-auto flex items-center gap-2 sm:gap-3">
                            {isAuthenticated ? (
                                <Link
                                    href={dashboard()}
                                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-2.5 text-sm font-semibold sm:px-4 text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                >
                                    Dasbor
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-card px-2.5 text-sm font-semibold sm:px-4 text-foreground transition-colors hover:border-primary hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
                                    >
                                        Masuk
                                    </Link>
                                    {canRegister && (
                                        <Link
                                            href={register()}
                                            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-2.5 text-sm font-semibold sm:px-4 text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                        >
                                            Daftar
                                        </Link>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                    <SectionNav className="flex justify-center gap-2 sm:gap-5 md:hidden" />
                </header>

                <main id="main">
                    <section className="bg-linear-to-b from-secondary/70 to-background">
                        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:px-8">
                            <div>
                                <p className="text-sm font-semibold tracking-wide text-primary uppercase">
                                    Ta&apos;aruf terarah · 19+
                                </p>
                                <h1 className="mt-3 font-serif text-4xl leading-[1.12] font-semibold text-heading md:text-5xl lg:text-6xl">
                                    Saling mengenal, dengan tenang.
                                </h1>
                                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                                    Zawjan membantu Muslim dewasa Indonesia
                                    berusia 19 tahun ke atas membangun
                                    perkenalan menuju pernikahan melalui biodata
                                    terstruktur, privasi bertahap, dan
                                    pendampingan keluarga yang jelas.
                                </p>
                                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                    {isAuthenticated ? (
                                        <Link
                                            href={dashboard()}
                                            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                        >
                                            Buka Dasbor
                                        </Link>
                                    ) : (
                                        canRegister && (
                                            <Link
                                                href={register()}
                                                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                            >
                                                Mulai Ta&apos;aruf
                                            </Link>
                                        )
                                    )}
                                    <a
                                        href="#proses"
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-card px-6 text-base font-semibold text-heading transition-colors hover:border-primary hover:bg-secondary/50 focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
                                    >
                                        Pelajari Proses
                                    </a>
                                </div>
                            </div>

                            <aside
                                aria-label="Ringkasan prinsip Zawjan"
                                className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7"
                            >
                                <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                                    Hangat · Terjaga · Terarah
                                </p>
                                <h2 className="mt-2 font-serif text-2xl font-semibold text-heading">
                                    Dirancang untuk kejelasan, bukan
                                    ketergesaan.
                                </h2>
                                <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2
                                            className="mt-0.5 size-4 shrink-0 text-primary"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Ruang perkenalan melibatkan empat
                                            anggota: kedua peserta dan
                                            masing-masing pendamping.
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2
                                            className="mt-0.5 size-4 shrink-0 text-primary"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Satu pengajuan eksklusif pada satu
                                            waktu hingga disepakati atau
                                            diakhiri.
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2
                                            className="mt-0.5 size-4 shrink-0 text-primary"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Foto bersifat privat secara default
                                            dan hanya dibuka atas izin pemilik
                                            serta konfirmasi pendamping.
                                        </span>
                                    </li>
                                </ul>
                            </aside>
                        </div>
                    </section>

                    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
                        <h2
                            id="proses"
                            tabIndex={-1}
                            className="font-serif text-3xl font-semibold text-heading md:text-4xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                        >
                            Empat tahap perkenalan yang terjaga
                        </h2>
                        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
                            Setiap langkah dirancang agar niat, persetujuan, dan
                            batas privasi tetap jelas sejak awal.
                        </p>

                        <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                            {PROCESS_STEPS.map((step, index) => {
                                const Icon = step.icon;
                                return (
                                    <li
                                        key={step.title}
                                        className="rounded-2xl border border-border bg-card p-5 shadow-xs"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                                                <Icon
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <span className="text-sm font-semibold text-muted-foreground">
                                                Tahap {index + 1}
                                            </span>
                                        </div>
                                        <h3 className="mt-4 text-lg font-semibold text-foreground">
                                            {step.title}
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                            {step.body}
                                        </p>
                                    </li>
                                );
                            })}
                        </ol>
                    </section>

                    <section className="bg-feature py-14 text-white md:py-20">
                        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                            <h2
                                id="privasi"
                                tabIndex={-1}
                                className="font-serif text-3xl font-semibold text-white md:text-4xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                            >
                                Privasi yang dibuka secara bertahap
                            </h2>

                            <ul className="mt-8 grid gap-4 md:grid-cols-3">
                                {PRIVACY_ITEMS.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <li
                                            key={item.title}
                                            className="rounded-2xl border border-white/15 bg-white/5 p-5"
                                        >
                                            <Icon
                                                className="size-6 text-mint"
                                                aria-hidden="true"
                                            />
                                            <h3 className="mt-3 text-lg font-semibold text-white">
                                                {item.title}
                                            </h3>
                                            <p className="mt-2 text-sm leading-relaxed text-white/80">
                                                {item.body}
                                            </p>
                                        </li>
                                    );
                                })}
                            </ul>

                            <p className="mt-6 max-w-3xl text-sm text-white/75">
                                Pencabutan akses menghentikan penayangan foto di
                                aplikasi ke depan, namun sistem tidak dapat
                                menjamin penghapusan salinan yang sudah dilihat
                                atau disimpan sebelumnya.
                            </p>
                        </div>
                    </section>

                    <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-2 lg:px-8">
                        <div>
                            <h2 className="font-serif text-3xl font-semibold text-heading">
                                Cakupan pemeriksaan akun
                            </h2>
                            <div className="mt-6 grid gap-4 sm:grid-cols-2">
                                <div className="rounded-2xl border border-border bg-card p-5">
                                    <p className="font-semibold text-primary">
                                        Yang diperiksa
                                    </p>
                                    <ul className="mt-3 space-y-2.5 text-sm text-foreground">
                                        {VERIFICATION_CHECKS.map((item) => (
                                            <li
                                                key={item}
                                                className="flex gap-2"
                                            >
                                                <CheckCircle2
                                                    className="mt-0.5 size-4 shrink-0 text-primary"
                                                    aria-hidden="true"
                                                />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="rounded-2xl border border-border bg-card p-5">
                                    <p className="font-semibold text-muted-foreground">
                                        Yang tidak dibuktikan
                                    </p>
                                    <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                                        {VERIFICATION_LIMITS.map((item) => (
                                            <li
                                                key={item}
                                                className="flex gap-2"
                                            >
                                                <MinusCircle
                                                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                                    aria-hidden="true"
                                                />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl bg-secondary p-6 md:p-8">
                            <h2 className="font-serif text-3xl font-semibold text-heading">
                                Peran Pendamping Ta&apos;aruf
                            </h2>
                            <p className="mt-4 text-base leading-relaxed text-foreground">
                                Kedua calon peserta wajib memiliki akun
                                Pendamping Ta&apos;aruf masing-masing yang
                                terverifikasi secara mandiri (minimal 18 tahun).
                                Setelah kedua peserta saling menerima pengajuan,
                                kedua pendamping harus menyetujui perkenalan
                                tersebut sebelum percakapan dibuka.
                            </p>
                            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                                Penunjukan pendamping oleh peserta bersifat
                                kepercayaan pribadi dan tidak membuktikan
                                hubungan darah maupun status wali nikah secara
                                hukum.
                            </p>
                        </div>
                    </section>

                    <section className="mx-auto max-w-3xl px-4 pb-14 sm:px-6 md:pb-20 lg:px-8">
                        <h2
                            id="faq"
                            tabIndex={-1}
                            className="font-serif text-3xl font-semibold text-heading focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
                        >
                            Pertanyaan yang sering diajukan
                        </h2>
                        <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
                            {FAQ_ITEMS.map((item) => (
                                <details key={item.q} className="group p-4">
                                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none">
                                        <span>{item.q}</span>
                                        <span
                                            className="text-lg text-primary transition-transform group-open:rotate-45"
                                            aria-hidden="true"
                                        >
                                            +
                                        </span>
                                    </summary>
                                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                        {item.a}
                                    </p>
                                </details>
                            ))}
                        </div>
                    </section>

                    <section className="bg-background py-14">
                        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
                            <h2 className="font-serif text-3xl font-semibold text-heading">
                                Siap memulai dengan tenang?
                            </h2>
                            <p className="mt-3 text-base text-muted-foreground">
                                Buat akun untuk mengisi biodata atau masuk jika
                                Anda sudah terdaftar.
                            </p>
                            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                                {isAuthenticated ? (
                                    <Link
                                        href={dashboard()}
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                    >
                                        Buka Dasbor
                                    </Link>
                                ) : (
                                    <>
                                        {canRegister && (
                                            <Link
                                                href={register()}
                                                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-6 text-base font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                                            >
                                                Buat Akun
                                            </Link>
                                        )}
                                        <Link
                                            href={login()}
                                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-card px-6 text-base font-semibold text-heading transition-colors hover:border-primary hover:bg-secondary/50 focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
                                        >
                                            Masuk
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-border bg-card py-8">
                    <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
                        <div>
                            <p className="font-semibold text-heading">
                                Zawjan · Ta&apos;aruf dengan niat yang terjaga
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Zawjan tidak melangsungkan akad nikah dan bukan
                                layanan KUA.
                            </p>
                        </div>
                        <div className="flex items-center gap-4">
                            {isAuthenticated ? (
                                <Link
                                    href={dashboard()}
                                    className="font-semibold text-primary hover:underline"
                                >
                                    Dasbor
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="font-semibold text-primary hover:underline"
                                    >
                                        Masuk
                                    </Link>
                                    {canRegister && (
                                        <Link
                                            href={register()}
                                            className="font-semibold text-primary hover:underline"
                                        >
                                            Daftar
                                        </Link>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
