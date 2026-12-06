import { Link, router, usePage } from '@inertiajs/react';
import {
    Flag,
    LayoutGrid,
    LogOut,
    Settings,
    ShieldCheck,
    ShieldHalf,
    Users,
} from 'lucide-react';
import { AdminLogo } from '@/components/admin/admin-logo';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { access, dashboard, kyc, logout, reports, users } from '@/routes/admin';
import type { AdminNavItem, SharedAdmin } from '@/types';

const itemClass =
    'flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[0.95rem] transition-colors';

const badgeTones = {
    amber: 'bg-amber-50 text-honor ring-1 ring-amber-200',
    red: 'bg-red-50 text-red-600 ring-1 ring-red-200',
};

export function AdminSidebar() {
    const { isCurrentUrl } = useCurrentUrl();
    const { admin } = usePage<{ admin: SharedAdmin }>().props;

    const items: AdminNavItem[] = [
        {
            label: 'Dashboard',
            icon: LayoutGrid,
            href: dashboard().url,
            permission: 'dashboard',
        },
        {
            label: 'Manajemen Pengguna',
            icon: Users,
            href: users().url,
            permission: 'dashboard',
        },
        {
            label: 'Verifikasi KYC',
            icon: ShieldCheck,
            href: kyc().url,
            permission: 'kyc_view',
            badge: { value: admin.badges.kyc, tone: 'amber' },
        },
        {
            label: 'Laporan Pengguna',
            icon: Flag,
            href: reports().url,
            permission: 'reports',
            badge: { value: admin.badges.reports, tone: 'red' },
        },
        {
            label: 'Hak Akses & Keamanan',
            icon: ShieldHalf,
            href: access().url,
            permission: 'rbac',
        },
        // Not designed yet: rendered as unavailable, not as a dead link.
        { label: 'Pengaturan', icon: Settings, href: null },
    ];

    return (
        <aside className="fixed inset-y-0 left-0 z-30 flex w-66 flex-col border-r border-slate-200/80 bg-white">
            <div className="border-b border-slate-200/80 px-6 pt-6 pb-5">
                <AdminLogo />
            </div>

            <nav
                className="flex-1 overflow-y-auto px-4 pt-5"
                aria-label="Navigasi moderator"
            >
                <p className="mb-2 px-2 text-[0.7rem] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    Menu Utama
                </p>
                <ul className="space-y-1">
                    {items.map(
                        ({ label, icon: Icon, href, badge, permission }) => {
                            const allowed =
                                !permission ||
                                admin.permissions.includes(permission);

                            if (href === null || !allowed) {
                                return (
                                    <li key={label}>
                                        <span
                                            aria-disabled="true"
                                            title={
                                                href === null
                                                    ? 'Segera hadir'
                                                    : 'Peran Anda tidak memiliki akses'
                                            }
                                            className={cn(
                                                itemClass,
                                                'cursor-not-allowed border-transparent text-slate-500',
                                            )}
                                        >
                                            <Icon
                                                className="size-5"
                                                strokeWidth={1.75}
                                            />
                                            <span className="flex-1 whitespace-nowrap">
                                                {label}
                                            </span>
                                        </span>
                                    </li>
                                );
                            }

                            const active = isCurrentUrl(href);

                            return (
                                <li key={label}>
                                    <Link
                                        href={href}
                                        prefetch
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                        className={cn(
                                            itemClass,
                                            active
                                                ? 'border-brand/20 bg-mint font-semibold text-brand-deep'
                                                : 'border-transparent text-slate-700 hover:bg-porcelain hover:text-brand-deep',
                                        )}
                                    >
                                        <Icon
                                            className="size-5"
                                            strokeWidth={active ? 2.25 : 1.75}
                                        />
                                        <span className="flex-1 whitespace-nowrap">
                                            {label}
                                        </span>
                                        {badge && badge.value > 0 && (
                                            <span
                                                className={cn(
                                                    'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold',
                                                    active
                                                        ? 'bg-brand-deep text-white'
                                                        : badgeTones[
                                                              badge.tone
                                                          ],
                                                )}
                                            >
                                                {badge.value}
                                            </span>
                                        )}
                                    </Link>
                                </li>
                            );
                        },
                    )}
                </ul>
            </nav>

            <div className="border-t border-slate-200/80 px-4 py-5">
                <Link
                    href={logout()}
                    as="button"
                    onClick={() => router.flushAll()}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                    <LogOut className="size-5" strokeWidth={1.75} />
                    Keluar
                </Link>
            </div>
        </aside>
    );
}
