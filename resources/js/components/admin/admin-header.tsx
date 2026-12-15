import { usePage } from '@inertiajs/react';
import { Bell, Shield, UserRound } from 'lucide-react';
import { demoAction } from '@/lib/admin-demo';
import type { SharedAdmin } from '@/types';

const pageTitles: Record<string, string> = {
    'admin/dashboard': 'Dashboard',
    'admin/users': 'Manajemen Pengguna',
    'admin/kyc': 'Verifikasi KYC',
    'admin/reports': 'Laporan Pengguna',
    'admin/access': 'Hak Akses & Keamanan',
};

export function AdminHeader() {
    const page = usePage<{ admin: SharedAdmin }>();
    const { admin } = page.props;
    const title = pageTitles[page.component] ?? 'Ikhtisar Sistem';
    const isDashboard = page.component === 'admin/dashboard';

    return (
        <header className="sticky top-0 z-20 flex h-[76px] items-center gap-6 border-b border-slate-200/80 bg-white/95 px-8 backdrop-blur">
            <div className="min-w-0 flex-1">
                {isDashboard ? (
                    <>
                        <nav
                            aria-label="Breadcrumb"
                            className="text-[0.7rem] font-semibold tracking-[0.12em] text-slate-500 uppercase"
                        >
                            Pusat Moderasi Ta'aruf{' '}
                            <span className="mx-1 text-slate-300">/</span>{' '}
                            <span className="text-brand">Ikhtisar Sistem</span>
                        </nav>
                        <h1 className="mt-0.5 font-display text-2xl font-semibold text-brand-deep">
                            {title}
                        </h1>
                    </>
                ) : (
                    <nav
                        aria-label="Breadcrumb"
                        className="flex items-center gap-2 text-[0.95rem] text-slate-600"
                    >
                        <Shield className="size-4" strokeWidth={1.75} />
                        Pusat Moderasi Ta'aruf
                        <span className="text-slate-300">/</span>
                        <span
                            aria-current="page"
                            className="font-semibold text-brand-deep"
                        >
                            {title}
                        </span>
                    </nav>
                )}
            </div>

            <button
                type="button"
                onClick={() => demoAction('Belum ada notifikasi baru')}
                aria-label="Notifikasi"
                className="relative grid size-10 cursor-pointer place-items-center rounded-xl text-slate-600 hover:bg-porcelain hover:text-brand-deep"
            >
                <Bell className="size-5" strokeWidth={1.75} />
                <span className="absolute top-2 right-2.5 size-2 rounded-full bg-red-500 ring-2 ring-white" />
            </button>

            <div className="flex items-center gap-3 border-l border-slate-200 pl-6">
                <div className="text-right leading-tight">
                    <p className="text-sm font-semibold text-slate-800">
                        {admin.name}
                    </p>
                    <p className="text-xs text-brand">{admin.role}</p>
                </div>
                <span className="relative grid size-10 place-items-center rounded-full bg-brand-deep text-white">
                    <UserRound className="size-5" strokeWidth={1.75} />
                    <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                </span>
            </div>
        </header>
    );
}
