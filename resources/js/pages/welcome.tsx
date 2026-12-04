import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    FileLock2,
    HeartHandshake,
    MailCheck,
    Settings2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { dashboard, home, login, register } from '@/routes';

const steps = [
    {
        icon: MailCheck,
        title: 'Konfirmasi email',
        detail: 'Konfirmasi alamat email yang Anda gunakan untuk masuk.',
    },
    {
        icon: Settings2,
        title: 'Lengkapi data profil',
        detail: 'Isi tanggal lahir, nomor telepon, dan domisili di pengaturan akun.',
    },
    {
        icon: FileLock2,
        title: 'Siapkan CV pribadi',
        detail: 'Peserta dapat menyimpan dan meninjau draf CV untuk dirinya sendiri.',
    },
    {
        icon: HeartHandshake,
        title: 'Kelola undangan Pendamping',
        detail: 'Peserta dapat mengirim undangan. Pendamping dapat menerima undangan dengan kode.',
    },
];

const faq = [
    {
        question: 'Apakah konfirmasi email memverifikasi identitas?',
        answer: 'Konfirmasi email memeriksa akses ke alamat email akun. Layanan verifikasi identitas belum tersedia.',
    },
    {
        question: 'Apa yang terjadi setelah undangan diterima?',
        answer: 'Hubungan dicatat dengan status menunggu kelayakan. Aktivasi Pendamping belum tersedia.',
    },
    {
        question: 'Apakah saya bisa melihat profil calon?',
        answer: 'Pencarian calon dan pencocokan belum tersedia.',
    },
];

export default function Welcome({ canRegister }: { canRegister: boolean }) {
    const { user } = useAuth();
    const primary = user
        ? { href: dashboard(), label: 'Buka dasbor' }
        : canRegister
          ? { href: register(), label: 'Daftar akun' }
          : { href: login(), label: 'Masuk' };

    return (
        <>
            <Head title="Beranda" />
            <div className="min-h-screen bg-card text-foreground">
                <header className="border-b">
                    <nav
                        aria-label="Navigasi utama"
                        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6"
                    >
                        <Link
                            href={home()}
                            className="font-serif text-2xl font-semibold text-emerald-950 dark:text-emerald-100"
                        >
                            Zawjan
                        </Link>
                        <div className="order-last flex w-full items-center gap-5 text-sm font-medium sm:order-none sm:w-auto">
                            <a href="#proses" className="py-2 hover:underline">
                                Proses
                            </a>
                            <a href="#privasi" className="py-2 hover:underline">
                                Privasi
                            </a>
                            <a href="#faq" className="py-2 hover:underline">
                                FAQ
                            </a>
                        </div>
                        <div className="flex items-center gap-2">
                            {user ? (
                                <Button asChild variant="outline">
                                    <Link href={dashboard()}>Dasbor</Link>
                                </Button>
                            ) : (
                                <>
                                    <Button asChild variant="ghost">
                                        <Link href={login()}>Masuk</Link>
                                    </Button>
                                    {canRegister && (
                                        <Button
                                            asChild
                                            className="bg-[#137547] text-white hover:bg-[#0e4d31]"
                                        >
                                            <Link href={register()}>
                                                Daftar
                                            </Link>
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                    </nav>
                </header>

                <main>
                    <section className="bg-gradient-to-b from-[#e9f6ee] to-card dark:from-[#102f24]">
                        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:py-20">
                            <div>
                                <h1 className="font-serif text-4xl leading-tight font-semibold text-emerald-950 sm:text-5xl lg:text-6xl dark:text-emerald-100">
                                    Ta’aruf dengan niat yang terjaga
                                </h1>
                                <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                                    Siapkan CV ta’aruf secara pribadi dan kelola
                                    undangan Pendamping dalam satu akun.
                                </p>
                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Button
                                        asChild
                                        size="lg"
                                        className="min-h-11 bg-[#137547] text-white hover:bg-[#0e4d31]"
                                    >
                                        <Link href={primary.href}>
                                            {primary.label}
                                            <ArrowRight aria-hidden />
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="outline"
                                        className="min-h-11"
                                    >
                                        <a href="#proses">Pelajari proses</a>
                                    </Button>
                                </div>
                                {!user && !canRegister && (
                                    <p className="mt-3 text-sm text-muted-foreground">
                                        Pendaftaran akun belum tersedia.
                                    </p>
                                )}
                            </div>
                            <img
                                src="/zawjan-hero.svg"
                                width="560"
                                height="480"
                                alt=""
                                className="h-auto w-full rounded-[28px] border shadow-sm"
                            />
                        </div>
                    </section>

                    <section
                        id="proses"
                        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16"
                    >
                        <h2 className="font-serif text-3xl font-semibold">
                            Persiapan ta’aruf
                        </h2>
                        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {steps.map(({ icon: Icon, title, detail }) => (
                                <li
                                    key={title}
                                    className="rounded-2xl border bg-card p-5"
                                >
                                    <Icon
                                        className="size-10 rounded-full bg-emerald-100 p-2.5 text-emerald-900"
                                        aria-hidden
                                    />
                                    <h3 className="mt-4 font-semibold">
                                        {title}
                                    </h3>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        {detail}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section
                        id="privasi"
                        className="bg-[#0e4d31] py-12 text-white lg:py-16"
                    >
                        <div className="mx-auto max-w-6xl px-4 sm:px-6">
                            <h2 className="font-serif text-3xl font-semibold">
                                Privasi saat mempersiapkan diri
                            </h2>
                            <div className="mt-6 grid gap-4 md:grid-cols-3">
                                <div className="rounded-2xl border border-white/20 bg-white/5 p-5">
                                    <h3 className="font-semibold">
                                        Draf untuk Anda
                                    </h3>
                                    <p className="mt-2 text-sm text-white/85">
                                        Draf dan pratinjau CV hanya dapat dibuka
                                        oleh pemilik akun.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/20 bg-white/5 p-5">
                                    <h3 className="font-semibold">
                                        Penerbitan CV
                                    </h3>
                                    <p className="mt-2 text-sm text-white/85">
                                        Penerbitan dan pengungkapan CV kepada
                                        pihak lain belum tersedia.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/20 bg-white/5 p-5">
                                    <h3 className="font-semibold">
                                        Kode undangan
                                    </h3>
                                    <p className="mt-2 text-sm text-white/85">
                                        Bagikan kode undangan hanya kepada
                                        Pendamping yang Anda pilih.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
                        <div>
                            <h2 className="font-serif text-3xl font-semibold">
                                Verifikasi akun
                            </h2>
                            <p className="mt-3 text-muted-foreground">
                                Konfirmasi email tersedia untuk memastikan akses
                                ke alamat email akun. Verifikasi identitas dan
                                usia masih menunggu layanan pemeriksaan.
                            </p>
                        </div>
                        <div className="rounded-2xl bg-[#e9f6ee] p-6 text-emerald-950 dark:bg-[#102f24] dark:text-emerald-100">
                            <h2 className="font-serif text-3xl font-semibold">
                                Pendamping ta’aruf
                            </h2>
                            <p className="mt-3">
                                Pendamping adalah orang tepercaya yang Anda
                                pilih. Undangan dapat diterima dengan kode.
                                Hubungan yang tercatat menunggu penetapan
                                kelayakan.
                            </p>
                        </div>
                    </section>

                    <section
                        id="faq"
                        className="mx-auto max-w-3xl px-4 pb-12 sm:px-6 lg:pb-16"
                    >
                        <h2 className="font-serif text-3xl font-semibold">
                            Pertanyaan umum
                        </h2>
                        <div className="mt-5 divide-y rounded-2xl border">
                            {faq.map(({ question, answer }) => (
                                <details key={question} className="px-4">
                                    <summary className="cursor-pointer py-4 font-semibold">
                                        {question}
                                    </summary>
                                    <p className="pb-4 text-sm text-muted-foreground">
                                        {answer}
                                    </p>
                                </details>
                            ))}
                        </div>
                    </section>
                </main>

                <footer className="border-t">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
                        <Link
                            href={home()}
                            className="font-serif text-xl font-semibold"
                        >
                            Zawjan
                        </Link>
                        <Button asChild variant="outline">
                            <Link href={primary.href}>{primary.label}</Link>
                        </Button>
                    </div>
                </footer>
            </div>
        </>
    );
}
