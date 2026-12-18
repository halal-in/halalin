import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    ChevronDown,
    Home,
    LogOut,
    Menu,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { workspaceLinks } from '@/features/workspace-links';
import { dashboard, logout, onboarding } from '@/routes';

export default function Navbar() {
    const { url } = usePage();
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const role = user?.role?.name;
    const member = role === 'candidate' || role === 'guardian';
    const navItems = user?.emailConfirmed ? workspaceLinks(role) : [];

    const isActive = (href: string) => {
        const path = url.split(/[?#]/, 1)[0];
        return path === href || path.startsWith(`${href}/`);
    };

    return (
        <header className="sticky top-0 z-30 w-full border-b border-border bg-card dark:bg-background">
            <div className="mx-auto flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-8 xl:px-20">
                <div className="flex shrink-0 items-center">
                    <Link
                        href="/"
                        className="flex gap-3 items-center font-serif text-xl font-bold tracking-tight text-heading sm:text-2xl"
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

                <div className="flex items-center justify-self-end gap-2.5 sm:gap-4">
                    <button
                        type="button"
                        aria-label="Notifikasi"
                        className="relative rounded-full p-1.5 text-foreground hover:bg-accent"
                    >
                        <Bell className="h-5 w-5" strokeWidth={1.8} />
                    </button>

                    <div className="relative">
                        <button
                            type="button"
                            aria-expanded={menuOpen}
                            onClick={() => setMenuOpen((prev) => !prev)}
                            className="flex max-w-24 min-[380px]:max-w-32.5 cursor-pointer items-center gap-1.5 truncate rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent sm:max-w-50 sm:text-sm"
                        >
                            <span className="truncate">
                                {user?.name ?? 'Guest'}
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-current" />
                        </button>

                        {menuOpen && (
                            <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-border bg-popover py-1.5 shadow-lg">
                                <Link
                                    href={member && !user?.emailConfirmed ? onboarding.url() : dashboard.url()}
                                    onClick={() => setMenuOpen(false)}
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-medium text-foreground hover:bg-accent"
                                >
                                    <Home className="h-4 w-4 text-muted-foreground" />
                                    {member && !user?.emailConfirmed ? 'Langkah memulai' : 'Dasbor'}
                                </Link>
                                <div className="my-1 border-t border-border" />
                                {member && user?.emailConfirmed && (
                                    <>
                                        <Link
                                            href="/verifikasi"
                                            onClick={() => setMenuOpen(false)}
                                            className="block px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
                                        >
                                            Verifikasi KYC
                                        </Link>
                                        <Link
                                            href="/privasi"
                                            onClick={() => setMenuOpen(false)}
                                            className="block px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
                                        >
                                            Privasi &amp; Foto
                                        </Link>
                                        <Link
                                            href="/keamanan"
                                            onClick={() => setMenuOpen(false)}
                                            className="block px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
                                        >
                                            Keamanan &amp; Laporan
                                        </Link>
                                    </>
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
                                    className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-left text-sm font-medium text-danger-foreground hover:bg-danger"
                                >
                                    <LogOut className="h-4 w-4" />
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
