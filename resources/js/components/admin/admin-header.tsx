import { router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { Bell, Shield, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { SharedAdmin } from '@/types';

const pageTitles: Record<string, string> = {
    'admin/dashboard': 'Dashboard',
    'admin/users': 'Manajemen Pengguna',
    'admin/kyc': 'Verifikasi Identitas',
    'admin/reports': 'Laporan Pengguna',
    'admin/access': 'Hak Akses & Keamanan',
};

type AdminAlertPayload = {
    type?: string;
    title?: string;
    body?: string;
    url?: string;
};

export function AdminHeader() {
    const page = usePage<{ admin: SharedAdmin }>();
    const { admin } = page.props;
    const title = pageTitles[page.component] ?? 'Ikhtisar Sistem';
    const isDashboard = page.component === 'admin/dashboard';
    const [notifOpen, setNotifOpen] = useState(false);
    const notifRef = useRef<HTMLDivElement | null>(null);

    const items = admin.notifications ?? [];
    const totalPending = admin.badges.kyc + admin.badges.reports;

    const reloadOnly =
        page.component === 'admin/kyc'
            ? ['admin', 'applicants']
            : page.component === 'admin/reports'
              ? ['admin', 'tickets', 'stats']
              : page.component === 'admin/dashboard'
                ? ['admin', 'stats', 'kycQueue']
                : ['admin'];

    useEcho<AdminAlertPayload>(
        'admin.moderation',
        '.AdminModerationAlert',
        (payload) => {
            toast.info(payload.title ?? 'Permintaan moderasi baru', {
                description: payload.body,
            });
            router.reload({ only: reloadOnly });
        },
        [page.component],
    );

    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState === 'visible') {
                router.reload({ only: reloadOnly });
            }
        };

        window.addEventListener('focus', refresh);

        return () => window.removeEventListener('focus', refresh);
    }, [page.component]);

    useEffect(() => {
        if (!notifOpen) {
            return;
        }

        const onClickOutside = (event: MouseEvent) => {
            if (
                notifRef.current &&
                !notifRef.current.contains(event.target as Node)
            ) {
                setNotifOpen(false);
            }
        };

        document.addEventListener('mousedown', onClickOutside);

        return () => document.removeEventListener('mousedown', onClickOutside);
    }, [notifOpen]);

    return (
        <header className="sticky top-0 z-20 flex h-[76px] items-center gap-6 border-b border-slate-200/80 bg-white/95 px-8 backdrop-blur">
            <div className="min-w-0 flex-1">
                {isDashboard ? (
                    <h1 className="font-display text-2xl font-semibold text-brand-deep">
                        {title}
                    </h1>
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

            <div className="flex items-center gap-4">
                <div ref={notifRef} className="relative">
                    <button
                        type="button"
                        aria-label="Notifikasi Moderasi"
                        aria-expanded={notifOpen}
                        onClick={() => setNotifOpen((prev) => !prev)}
                        className="relative grid size-10 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-porcelain text-slate-700 hover:bg-white hover:text-brand-deep"
                    >
                        <Bell className="size-4.5" strokeWidth={1.8} />
                        {totalPending > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                                {totalPending > 9 ? '9+' : totalPending}
                            </span>
                        )}
                    </button>

                    {notifOpen && (
                        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-96">
                            <div className="flex items-center justify-between border-b border-slate-100 bg-porcelain px-4 py-2.5">
                                <span className="text-sm font-semibold text-brand-deep">
                                    Notifikasi Antrean
                                </span>
                                <span className="text-xs text-slate-500">
                                    {totalPending > 0
                                        ? `${totalPending} menunggu`
                                        : 'Semua selesai'}
                                </span>
                            </div>
                            {items.length === 0 ? (
                                <p className="px-4 py-6 text-center text-sm text-slate-500">
                                    Tidak ada notifikasi baru. Semua antrean KYC
                                    dan laporan sudah ditangani.
                                </p>
                            ) : (
                                <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                                    {items.map((item) => (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setNotifOpen(false);
                                                    router.visit(item.url);
                                                }}
                                                className="w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-porcelain"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="text-sm font-semibold text-brand-deep">
                                                        {item.title}
                                                    </p>
                                                    <span
                                                        className={`mt-1.5 size-2 shrink-0 rounded-full ${
                                                            item.type ===
                                                            'report'
                                                                ? 'bg-red-500'
                                                                : 'bg-amber-500'
                                                        }`}
                                                    />
                                                </div>
                                                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                                                    {item.body}
                                                </p>
                                                <p className="mt-1 text-[11px] text-slate-400">
                                                    {item.createdAt}
                                                </p>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                    <div className="text-right leading-tight">
                        <p className="text-sm font-semibold text-slate-800">
                            {admin.name}
                        </p>
                        <p className="text-xs text-brand">{admin.role}</p>
                    </div>
                    <span className="grid size-10 place-items-center rounded-full bg-brand-deep text-white">
                        <UserRound className="size-5" strokeWidth={1.75} />
                    </span>
                </div>
            </div>
        </header>
    );
}
