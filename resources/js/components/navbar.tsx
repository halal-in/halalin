import { Link, router, usePage } from '@inertiajs/react';
import { useEchoNotification } from '@laravel/echo-react';
import {
    Bell,
    CheckCheck,
    Home,
    LogOut,
    Menu,
    ShieldAlert,
    User,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/brand-logo';
import { workspaceLinks } from '@/features/workspace-links';
import { useAuth } from '@/hooks/use-auth';
import { logout, onboarding } from '@/routes';
import {
    read as markNotificationRead,
    readAll as markAllNotificationsRead,
} from '@/routes/notifications';
import { edit } from '@/routes/profile';
import type { SharedNotifications, UserNotificationItem } from '@/types';

type BroadcastedModerationNotification = {
    category?: string;
    action?: string;
    title?: string;
    body?: string;
};

function UserNotificationListener({ userId }: { userId: number }) {
    useEchoNotification<BroadcastedModerationNotification>(
        `App.Models.User.${userId}`,
        (notification) => {
            const title = notification.title ?? 'Notifikasi baru';
            const options = notification.body
                ? { description: notification.body }
                : undefined;

            if (notification.category === 'sanction') {
                toast.warning(title, options);
            } else if (notification.action === 'kyc.approved') {
                toast.success(title, options);
            } else {
                toast.info(title, options);
            }

            router.reload({ only: ['notifications'] });
        },
        undefined,
        [userId],
    );

    return null;
}

export default function Navbar() {
    const page = usePage<{ notifications?: SharedNotifications | null }>();
    const { url } = page;
    const notifications = page.props.notifications ?? null;
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const notifRef = useRef<HTMLDivElement | null>(null);

    const role = user?.role?.name;
    const member = role === 'candidate' || role === 'guardian';
    const roleLabel =
        role === 'candidate'
            ? 'Kandidat'
            : role === 'guardian'
              ? 'Wali Pendamping'
              : role
                ? 'Moderator'
                : 'Tamu';
    const navItems = user?.emailConfirmed ? workspaceLinks(role) : [];
    const unreadCount = notifications?.unreadCount ?? 0;
    const items = notifications?.items ?? [];

    useEffect(() => {
        if (!user) {
            return;
        }

        const refresh = () => {
            if (document.visibilityState === 'visible') {
                router.reload({ only: ['notifications'] });
            }
        };

        window.addEventListener('focus', refresh);

        return () => {
            window.removeEventListener('focus', refresh);
        };
    }, [user]);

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

    useEffect(() => {
        if (!menuOpen) {
            return;
        }

        const onClickOutside = (event: MouseEvent) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(event.target as Node)
            ) {
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', onClickOutside);

        return () => document.removeEventListener('mousedown', onClickOutside);
    }, [menuOpen]);

    const handleNotificationClick = (item: UserNotificationItem) => {
        setNotifOpen(false);
        router.post(markNotificationRead(item.id).url);
    };

    const handleMarkAllRead = () => {
        router.post(
            markAllNotificationsRead().url,
            {},
            { preserveScroll: true },
        );
    };

    const isActive = (href: string) => {
        const path = url.split(/[?#]/, 1)[0];
        return path === href || path.startsWith(`${href}/`);
    };

    return (
        <header className="sticky top-0 z-30 w-full border-b border-border bg-card dark:bg-background">
            {user && <UserNotificationListener userId={user.id} />}
            <div className="mx-auto flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8 xl:px-20">
                <div className="flex shrink-0 items-center">
                    <Link href="/" className="flex items-center rounded-xl">
                        <BrandLogo className="h-7 sm:h-8" />
                    </Link>
                </div>

                {/* Navigasi Desktop & Tablet */}
                <nav className="hidden items-center gap-1 lg:flex xl:gap-4">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);

                        return (
                            <Link
                                key={item.title}
                                aria-current={active ? 'page' : undefined}
                                href={item.href}
                                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm lg:px-4 ${
                                    active
                                        ? 'bg-secondary font-semibold text-secondary-foreground'
                                        : 'font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                }`}
                            >
                                <Icon className="h-4 w-4" strokeWidth={2} />
                                <span>{item.title}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex items-center gap-2.5 justify-self-end sm:gap-4">
                    <div ref={notifRef} className="relative">
                        <button
                            type="button"
                            aria-label="Notifikasi"
                            aria-expanded={notifOpen}
                            onClick={() => {
                                setNotifOpen((prev) => !prev);
                                setMenuOpen(false);
                            }}
                            className="relative cursor-pointer rounded-full p-1.5 text-foreground hover:bg-accent"
                        >
                            <Bell className="h-5 w-5" strokeWidth={1.8} />
                            {unreadCount > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </span>
                            )}
                        </button>

                        {notifOpen && (
                            <div className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-xl border border-border bg-popover shadow-lg sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96">
                                <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                                    <span className="text-sm font-semibold text-foreground">
                                        Notifikasi
                                    </span>
                                    {unreadCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleMarkAllRead}
                                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                                        >
                                            <CheckCheck className="h-3.5 w-3.5" />
                                            Tandai semua dibaca
                                        </button>
                                    )}
                                </div>
                                {items.length === 0 ? (
                                    <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                                        Belum ada notifikasi.
                                    </p>
                                ) : (
                                    <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                                        {items.map((item) => (
                                            <li key={item.id}>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleNotificationClick(
                                                            item,
                                                        )
                                                    }
                                                    className={`w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent ${
                                                        item.read
                                                            ? 'bg-transparent'
                                                            : 'bg-secondary/40'
                                                    }`}
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <p className="text-sm font-semibold text-foreground">
                                                            {item.title}
                                                        </p>
                                                        {!item.read && (
                                                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                                                        )}
                                                    </div>
                                                    {item.body && (
                                                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                                            {item.body}
                                                        </p>
                                                    )}
                                                    <p className="mt-1 text-[11px] text-muted-foreground/80">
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

                    <div ref={menuRef} className="relative">
                        <button
                            type="button"
                            aria-label={user?.name ?? 'Menu akun'}
                            aria-expanded={menuOpen}
                            onClick={() => {
                                setMenuOpen((prev) => !prev);
                                setNotifOpen(false);
                            }}
                            className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-primary/10 font-serif text-sm font-bold text-primary transition-colors hover:bg-accent dark:bg-[#214436] dark:text-[#D8F3E5]"
                        >
                            {(user?.name ?? 'U').slice(0, 2).toUpperCase()}
                        </button>

                        {menuOpen && (
                            <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-border bg-popover py-1.5 shadow-lg">
                                {/* Identitas singkat & label peran (rata tengah) */}
                                <div className="flex flex-col items-center px-4 py-3.5 text-center">
                                    <span className="flex size-14 items-center justify-center rounded-full border border-border bg-primary/10 font-serif text-xl font-bold text-primary dark:bg-[#214436] dark:text-[#D8F3E5]">
                                        {(user?.name ?? 'U')
                                            .slice(0, 2)
                                            .toUpperCase()}
                                    </span>
                                    <p className="mt-2 max-w-full truncate text-sm font-semibold text-foreground">
                                        {user?.name ?? 'Guest'}
                                    </p>
                                    <span className="mt-1 inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                                        {roleLabel}
                                    </span>
                                </div>

                                <div className="my-1 border-t border-border" />

                                {member && !user?.emailConfirmed && (
                                    <Link
                                        href={onboarding.url()}
                                        onClick={() => setMenuOpen(false)}
                                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-foreground hover:bg-accent"
                                    >
                                        <Home className="h-4 w-4 shrink-0 text-muted-foreground" />
                                        Langkah memulai
                                    </Link>
                                )}
                                <Link
                                    href={edit.url()}
                                    onClick={() => setMenuOpen(false)}
                                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-foreground hover:bg-accent"
                                >
                                    <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    Pengaturan Akun
                                </Link>
                                {member && user?.emailConfirmed && (
                                    <Link
                                        href="/keamanan"
                                        onClick={() => setMenuOpen(false)}
                                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-foreground hover:bg-accent"
                                    >
                                        <ShieldAlert className="h-4 w-4 shrink-0 text-muted-foreground" />
                                        Keamanan &amp; Laporan
                                    </Link>
                                )}

                                <div className="my-1 border-t border-border" />
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            logout().url,
                                            {},
                                            {
                                                onBefore: () =>
                                                    router.flushAll(),
                                            },
                                        )
                                    }
                                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-danger-foreground hover:bg-danger"
                                >
                                    <LogOut className="h-4 w-4 shrink-0" />
                                    Keluar
                                </button>
                            </div>
                        )}
                    </div>

                    {navItems.length > 0 && (
                        <button
                            type="button"
                            aria-label="Menu navigasi"
                            aria-expanded={mobileNavOpen}
                            onClick={() => setMobileNavOpen((prev) => !prev)}
                            className="rounded-lg p-1.5 text-foreground hover:bg-accent lg:hidden"
                        >
                            {mobileNavOpen ? (
                                <X className="h-5 w-5" strokeWidth={2} />
                            ) : (
                                <Menu className="h-5 w-5" strokeWidth={2} />
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* Navigasi Mobile (Hamburger Dropdown) */}
            {mobileNavOpen && navItems.length > 0 && (
                <nav className="flex flex-col gap-1 border-t border-border bg-popover px-4 py-3 lg:hidden">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);

                        return (
                            <Link
                                key={item.title}
                                aria-current={active ? 'page' : undefined}
                                href={item.href}
                                onClick={() => setMobileNavOpen(false)}
                                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                                    active
                                        ? 'bg-secondary font-semibold text-secondary-foreground'
                                        : 'font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                }`}
                            >
                                <Icon className="h-4 w-4" strokeWidth={2} />
                                <span>{item.title}</span>
                            </Link>
                        );
                    })}
                </nav>
            )}
        </header>
    );
}
