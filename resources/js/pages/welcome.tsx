import { Head, Link, usePage } from "@inertiajs/react";
import { ArrowRight, Plus } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { dashboard, home, login, register } from "@/routes";

type Props = {
    canRegister: boolean;
    documents: { title: string; url: string; status: string }[];
};

const PROCESS_STEPS = [
    {
        title: "Siapkan profil Anda",
        body: "Konfirmasi email, lengkapi CV ta’aruf, lalu ajukan verifikasi identitas. Draf CV tetap pribadi sampai Anda menerbitkannya.",
    },
    {
        title: "Undang pendamping",
        body: "Pilih orang dewasa yang Anda percaya. Pendamping perlu memiliki akun sendiri dan menjalani verifikasi.",
    },
    {
        title: "Ajukan perkenalan",
        body: "Fokus pada satu pengajuan aktif. Jika kedua peserta setuju, masing-masing pendamping akan dimintai persetujuan.",
    },
    {
        title: "Mulai percakapan berempat",
        body: "Setelah semua setuju, Anda dan calon pasangan dapat berbincang bersama kedua pendamping.",
    },
];

const FAQ_ITEMS = [
    {
        id: "eligibility",
        q: "Siapa yang dapat mendaftar?",
        a: "Usia minimum peserta ta’aruf adalah 19 tahun. Pendamping harus berusia minimal 18 tahun. Setiap akun hanya memiliki satu peran.",
    },
    {
        id: "verification",
        q: "Apa perbedaan konfirmasi email dan verifikasi identitas?",
        a: "Konfirmasi email memeriksa akses ke alamat email Anda. Verifikasi identitas memeriksa kecocokan identitas dan usia. Saat mendaftar, Anda juga perlu membaca dan menyetujui ketentuan sesuai peran Anda.",
    },
    {
        id: "invitation",
        q: "Apa yang terjadi setelah undangan pendamping diterima?",
        a: "Akun pendamping terhubung ke peserta yang mengundang. Setelah terverifikasi, pendamping dapat meninjau pengajuan ta’aruf dan bergabung di ruang percakapan berempat. Penunjukan ini tidak membuktikan hubungan darah maupun kewenangan sebagai wali nikah.",
    },
    {
        id: "profiles",
        q: "Kapan saya bisa melihat profil calon?",
        a: "Profil calon hanya terbuka bagi peserta yang memenuhi syarat setelah konfirmasi email, kelengkapan akun, dan publikasi CV aktif. Draf CV pribadi tetap tertutup sampai Anda menerbitkannya, dan foto baru terlihat atas izin pemilik serta konfirmasi pendamping.",
    },
    {
        id: "marital-status",
        q: "Apakah verifikasi menjamin status perkawinan?",
        a: "Tidak. Status perkawinan berasal dari keterangan pengguna. Zawjan tidak memeriksa catatan sipil dan tidak dapat menjamin niat, kecocokan, atau hasil perkenalan.",
    },
    {
        id: "kua",
        q: "Apakah Zawjan melayani akad nikah?",
        a: "Zawjan membantu proses perkenalan menuju pernikahan. Zawjan tidak melangsungkan akad nikah dan bukan layanan KUA.",
    },
] as const;

function FaqAccordion() {
    const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
    const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);

    const toggleItem = (id: string) => {
        setOpenItems((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleKeyDown = (
        event: KeyboardEvent<HTMLButtonElement>,
        index: number,
    ) => {
        const count = FAQ_ITEMS.length;
        let nextIndex: number | null = null;

        if (event.key === "ArrowDown") {
            nextIndex = (index + 1) % count;
        } else if (event.key === "ArrowUp") {
            nextIndex = (index - 1 + count) % count;
        } else if (event.key === "Home") {
            nextIndex = 0;
        } else if (event.key === "End") {
            nextIndex = count - 1;
        }

        if (nextIndex !== null) {
            event.preventDefault();
            triggerRefs.current[nextIndex]?.focus();
        }
    };

    return (
        <div className="divide-y border-y">
            {FAQ_ITEMS.map((item, index) => {
                const isOpen = Boolean(openItems[item.id]);
                const triggerId = `faq-trigger-${item.id}`;
                const panelId = `faq-panel-${item.id}`;

                return (
                    <div key={item.id}>
                        <h3>
                            <button
                                ref={(el) => {
                                    triggerRefs.current[index] = el;
                                }}
                                id={triggerId}
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={panelId}
                                onClick={() => toggleItem(item.id)}
                                onKeyDown={(event) =>
                                    handleKeyDown(event, index)
                                }
                                className="flex min-h-12 w-full items-center justify-between gap-4 rounded-lg py-5 text-left font-semibold text-foreground transition-colors hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                                <span>{item.q}</span>
                                <Plus
                                    aria-hidden="true"
                                    className={cn(
                                        "size-5 shrink-0 text-primary motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-reduce:transition-none",
                                        isOpen && "rotate-45",
                                    )}
                                />
                            </button>
                        </h3>
                        <div
                            id={panelId}
                            role="region"
                            aria-labelledby={triggerId}
                            aria-hidden={!isOpen}
                            inert={!isOpen}
                            className={cn(
                                "grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 motion-safe:ease-out motion-reduce:transition-none",
                                isOpen
                                    ? "grid-rows-[1fr] opacity-100"
                                    : "grid-rows-[0fr] opacity-0",
                            )}
                        >
                            <div className="overflow-hidden">
                                <p className="pr-8 pb-5 leading-7 text-muted-foreground">
                                    {item.a}
                                </p>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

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

export default function Welcome({ canRegister, documents = [] }: Props) {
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
                                <h1 className="font-serif text-4xl leading-[1.12] font-semibold text-balance text-heading md:text-5xl lg:text-6xl">
                                    Saling mengenal, dengan tenang.
                                </h1>
                                <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                                    Persiapkan ta’aruf menuju pernikahan bersama
                                    pendamping yang Anda percaya. Anda menentukan
                                    kapan dan dengan siapa foto dibagikan.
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

                            <img
                                src="/zawjan-journey.svg"
                                alt=""
                                width={480}
                                height={245}
                                className="mx-auto w-full max-w-lg rounded-b-3xl"
                            />
                        </div>
                    </section>

                    <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-14 sm:px-6 md:grid-cols-[2fr_3fr] md:gap-14 md:py-20 lg:px-8">
                        <div>
                            <h2
                                id="proses"
                                tabIndex={-1}
                                className="font-serif text-3xl font-semibold text-balance text-heading focus-visible:outline-2 focus-visible:outline-offset-4 md:text-4xl"
                            >
                                Empat langkah menuju perkenalan
                            </h2>
                            <img
                                src="/zawjan-tea.svg"
                                width={400}
                                height={250}
                                loading="lazy"
                                alt=""
                                className="mx-auto mt-6 w-60 max-w-full md:mt-10 md:w-full"
                            />
                        </div>
                        <ol className="divide-y border-y">
                            {PROCESS_STEPS.map((step, index) => (
                                <li key={step.title} className="flex gap-5 py-5 sm:gap-7">
                                    <span aria-hidden="true" className="font-serif text-3xl text-primary">
                                        0{index + 1}
                                    </span>
                                    <div>
                                        <h3 className="font-semibold">{step.title}</h3>
                                        <p className="mt-1 text-sm leading-6 text-muted-foreground sm:text-base">
                                            {step.body}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section className="bg-feature text-white">
                        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 md:grid-cols-[3fr_2fr] md:gap-12 md:py-20 lg:px-8">
                            <div>
                                <h2
                                    id="privasi"
                                    tabIndex={-1}
                                    className="font-serif text-3xl font-semibold text-balance focus-visible:outline-2 focus-visible:outline-offset-4 md:text-4xl"
                                >
                                    Anda yang menentukan siapa yang boleh melihat foto
                                </h2>
                                <p className="mt-5 leading-7 text-white/90">
                                    Foto Anda tetap pribadi sampai Anda memberi izin
                                    kepada penerima tertentu dan pendamping mengonfirmasinya.
                                </p>
                                <p className="mt-4 leading-7 text-white/90">
                                    Anda bisa mencabut akses untuk mencegah penayangan
                                    berikutnya. Salinan yang sudah disimpan penerima
                                    tidak dapat ditarik kembali.
                                </p>
                                <p className="mt-6 border-t border-white/25 pt-5 text-sm leading-6 text-mint">
                                    Merasa tidak nyaman? Anda dapat menghentikan
                                    perkenalan, memblokir pengguna, atau membuat
                                    laporan tanpa menunggu persetujuan pihak lain.
                                </p>
                            </div>
                            <img
                                src="/zawjan-private.svg"
                                width={400}
                                height={320}
                                loading="lazy"
                                alt=""
                                className="mx-auto w-56 max-w-full md:w-full"
                            />
                        </div>
                    </section>

                    <section className="mx-auto grid max-w-6xl items-start gap-7 px-4 py-14 sm:px-6 md:grid-cols-[2fr_3fr] md:gap-14 md:py-20 lg:px-8">
                        <h2
                            id="faq"
                            tabIndex={-1}
                            className="font-serif text-3xl font-semibold text-balance text-heading focus-visible:outline-2 focus-visible:outline-offset-4 md:text-4xl"
                        >
                            Pertanyaan yang sering diajukan
                        </h2>
                        <FaqAccordion />
                    </section>

                    <section className="bg-secondary">
                        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
                            <h2 className="font-serif text-3xl font-semibold text-balance text-heading">
                                {isAuthenticated
                                    ? "Lanjutkan langkah Anda"
                                    : canRegister
                                      ? "Siap memulai ta’aruf atau mendampingi?"
                                      : "Sudah punya akun Zawjan?"}
                            </h2>
                            <Link
                                href={isAuthenticated ? dashboard() : canRegister ? register() : login()}
                                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-xl bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                            >
                                {isAuthenticated ? "Buka dasbor" : canRegister ? "Buat akun" : "Masuk"}
                                <ArrowRight className="size-5" aria-hidden="true" />
                            </Link>
                        </div>
                    </section>
                </main>

                <footer className="border-t bg-card">
                    <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-10 gap-y-8 px-4 py-12 text-sm text-muted-foreground sm:px-6 lg:px-8">
                        <div className="w-full md:max-w-xs">
                            <Link
                                href={home()}
                                className="inline-flex rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                            >
                                <ZawjanWordmark />
                            </Link>
                            <p className="mt-3 max-w-xs leading-6">
                                Ta’aruf dengan niat yang terjaga. Zawjan tidak
                                melangsungkan akad nikah dan bukan layanan KUA.
                            </p>
                        </div>
                        <nav aria-label="Jelajahi Zawjan" className="grid content-start gap-2.5">
                            <p className="font-semibold text-heading">Jelajahi Zawjan</p>
                            {sectionLinks.map(({ href, label }) => (
                                <a
                                    key={href}
                                    href={href}
                                    className="w-fit rounded-sm py-0.5 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                >
                                    {label}
                                </a>
                            ))}
                        </nav>
                        {documents.length > 0 && (
                            <nav aria-label="Dokumen pendaftaran" className="grid content-start gap-2.5">
                                <p className="font-semibold text-heading">
                                    {documents.some((doc) => doc.status !== "approved")
                                        ? "Dokumen sementara · Uji coba"
                                        : "Dokumen pendaftaran"}
                                </p>
                                {documents.map(({ title, url }) => (
                                    <a
                                        key={title}
                                        href={url}
                                        rel="noreferrer"
                                        className="w-fit rounded-sm py-0.5 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                    >
                                        {title}
                                    </a>
                                ))}
                            </nav>
                        )}
                    </div>
                </footer>
            </div>
        </>
    );
}
