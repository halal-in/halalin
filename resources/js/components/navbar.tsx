import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    ChevronDown,
    Handshake,
    Home,
    Inbox,
    LayoutGrid,
    LogOut,
    Menu,
    MessageSquareText,
    ShieldCheck,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { chat, dashboard, logout } from '@/routes';
import { index as directory } from '@/routes/directory';
import { portal } from '@/routes/guardian';
import { index as pengajuan } from '@/routes/pengajuan';
import { index as taaruf } from '@/routes/taaruf';

export default function Navbar() {
    const { url } = usePage();
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const navItems = [
        {
            name: 'Direktori',
            href: directory().url,
            icon: LayoutGrid,
        },
        {
            name: 'Pengajuan',
            href: pengajuan().url,
            icon: Inbox,
        },
        {
            name: "Status Ta'aruf",
            href: taaruf().url,
            icon: Handshake,
        },
        {
            name: 'Obrolan',
            href: chat().url,
            icon: MessageSquareText,
        },
        {
            name: 'Portal wali',
            href: portal().url,
            icon: ShieldCheck,
        },
    ];

    const isActive = (href: string) => {
        const path = url.split(/[?#]/, 1)[0];
        return path === href || path.startsWith(`${href}/`);
    };

    return (
        <header className="sticky top-0 z-30 w-full border-b border-border/20 bg-white">
            <div className="mx-auto flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-20">
                <div className="flex shrink-0 items-center">
                    <Link
                        href="/"
                        className="flex gap-3 items-center font-serif text-xl font-bold tracking-tight text-[#125B44] sm:text-2xl"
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
                <nav className="hidden items-center gap-1 md:flex lg:gap-4">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);

                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors lg:px-4 ${
                                    active
                                        ? 'bg-[#EAF1EC] font-semibold text-[#125B44]'
                                        : 'font-medium text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                                }`}
                            >
                                <Icon
                                    className={`h-4 w-4 ${
                                        active
                                            ? 'text-[#125B44]'
                                            : 'text-gray-500'
                                    }`}
                                    strokeWidth={2}
                                />
                                <span>{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex items-center justify-self-end gap-2.5 sm:gap-4">
                    <button
                        type="button"
                        aria-label="Notifikasi"
                        className="relative rounded-full p-1.5 text-gray-700 transition-colors hover:bg-gray-100"
                    >
                        <Bell className="h-5 w-5" strokeWidth={1.8} />
                    </button>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setMenuOpen((prev) => !prev)}
                            className="flex max-w-32.5 cursor-pointer items-center gap-1.5 truncate rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1E322B] transition-colors hover:bg-gray-100 sm:max-w-50 sm:text-sm"
                        >
                            <span className="truncate">
                                {user?.name ?? 'Guest'}
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" />
                        </button>

                        {menuOpen && (
                            <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-gray-100 bg-white py-1.5 shadow-lg">
                                <Link
                                    href={dashboard().url}
                                    onClick={() => setMenuOpen(false)}
                                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm font-medium text-[#1E322B] transition-colors hover:bg-gray-50"
                                >
                                    <Home className="h-4 w-4 text-gray-500" />
                                    Dasbor
                                </Link>
                                <div className="my-1 border-t border-gray-100" />
                                <Link
                                    href="/verifikasi"
                                    onClick={() => setMenuOpen(false)}
                                    className="block px-4 py-2 text-sm font-medium text-[#1E322B] transition-colors hover:bg-[#F8F9F5]"
                                >
                                    Verifikasi KYC
                                </Link>
                                <Link
                                    href="/privasi"
                                    onClick={() => setMenuOpen(false)}
                                    className="block px-4 py-2 text-sm font-medium text-[#1E322B] transition-colors hover:bg-[#F8F9F5]"
                                >
                                    Privasi &amp; Foto
                                </Link>
                                <Link
                                    href="/keamanan"
                                    onClick={() => setMenuOpen(false)}
                                    className="block px-4 py-2 text-sm font-medium text-[#1E322B] transition-colors hover:bg-[#F8F9F5]"
                                >
                                    Keamanan &amp; Laporan
                                </Link>
                                <div className="my-1 border-t border-gray-100" />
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
                                    className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                                >
                                    <LogOut className="h-4 w-4" />
                                    Keluar
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        aria-label="Toggle menu"
                        onClick={() => setMobileNavOpen((prev) => !prev)}
                        className="rounded-lg p-1.5 text-gray-700 transition-colors hover:bg-gray-100 md:hidden"
                    >
                        {mobileNavOpen ? (
                            <X className="h-5 w-5" strokeWidth={2} />
                        ) : (
                            <Menu className="h-5 w-5" strokeWidth={2} />
                        )}
                    </button>
                </div>
            </div>

            {/* Navigasi Mobile (Hamburger Dropdown) */}
            {mobileNavOpen && (
                <nav className="flex flex-col gap-1 border-t border-border bg-white px-4 py-3 md:hidden">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);

                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                onClick={() => setMobileNavOpen(false)}
                                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                                    active
                                        ? 'bg-[#EAF1EC] font-semibold text-[#125B44]'
                                        : 'font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                }`}
                            >
                                <Icon
                                    className={`h-4 w-4 ${
                                        active ? 'text-[#125B44]' : 'text-gray-500'
                                    }`}
                                    strokeWidth={2}
                                />
                                <span>{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>
            )}
        </header>
    );
}
