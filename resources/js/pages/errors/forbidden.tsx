import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import { home } from '@/routes';

interface ForbiddenPageProps {
    status: number;
    message: string;
    isGuardianPortal: boolean;
    currentRole: string | null;
}

export default function ForbiddenPage({
    status = 403,
    message,
    isGuardianPortal,
    currentRole,
}: ForbiddenPageProps) {
    const { user } = useAuth();
    const backUrl = user?.homeUrl ?? home().url;
    const title = isGuardianPortal
        ? 'Portal Wali hanya untuk peran Guardian'
        : 'Akses halaman dibatasi';

    const description = isGuardianPortal
        ? 'Halaman Portal Pengawasan Wali hanya dapat diakses oleh akun dengan peran guardian yang terdaftar sebagai wali pendamping.'
        : message || 'Peran akun Anda tidak memiliki izin untuk membuka halaman ini.';

    return (
        <>
            <Head
                title={
                    isGuardianPortal
                        ? 'Akses Portal Wali Dibatasi'
                        : 'Akses Ditolak'
                }
            />

            <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center py-10 text-foreground sm:py-16">
                <div className="w-full rounded-2xl border border-border bg-card p-6 text-center shadow-xs sm:p-10">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-secondary text-primary">
                        <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />
                    </div>

                    <div className="mt-5 flex justify-center">
                        <Badge
                            variant="outline"
                            className="border-border bg-secondary px-3 py-1 text-xs font-semibold text-primary"
                        >
                            Kode {status} · Akses Dibatasi
                        </Badge>
                    </div>

                    <h1 className="mt-4 font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        {title}
                    </h1>

                    <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>

                    {currentRole && (
                        <p className="mt-4 inline-block rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-muted-foreground">
                            Peran akun Anda saat ini:{' '}
                            <span className="font-semibold text-foreground">
                                {currentRole}
                            </span>
                        </p>
                    )}

                    <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <Link
                            href={backUrl}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#125B44] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F4C39] sm:w-auto"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>Kembali</span>
                        </Link>

                        <Link
                            href={home().url}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary sm:w-auto"
                        >
                            <Home className="h-4 w-4 text-primary" />
                            <span>Ke Beranda</span>
                        </Link>
                    </div>
                </div>
            </div>
        </>
    );
}
