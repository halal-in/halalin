import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    Inbox,
    LayoutGrid,
    MessageSquareText,
    ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { chat } from '@/routes';
import { portal } from '@/routes/guardian';

export default function Navbar() {
    const { url } = usePage();
    const { user } = useAuth();

    const navItems = [
        {
            name: 'Direktori',
            href: '/directory',
            icon: LayoutGrid,
        },
        {
            name: 'Pengajuan',
            href: '/pengajuan',
            icon: Inbox,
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
        return url === href || url.startsWith(`${href}/`);
    };

    return (
        <header className="sticky top-0 z-30 w-full border-b border-[#E1E7DF] bg-white">
            <div className="mx-auto flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6 lg:px-20">
                <div className="flex shrink-0 items-center">
                    <Link
                        href="/"
                        className="font-serif text-xl font-bold tracking-tight text-[#125B44] sm:text-2xl"
                    >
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

                <div className="flex items-center gap-2.5 sm:gap-4">
                    <button
                        type="button"
                        aria-label="Notifikasi"
                        className="relative rounded-full p-1.5 text-gray-700 transition-colors hover:bg-gray-100"
                    >
                        <Bell className="h-5 w-5" strokeWidth={1.8} />
                    </button>

                    <span className="max-w-[130px] truncate text-xs font-semibold text-[#1E322B] sm:max-w-[200px] sm:text-sm">
                        {user?.name ?? 'Guest'}
                    </span>
                </div>
            </div>

            {/* Navigasi Mobile (Android / Layar Kecil) */}
            <nav className="grid grid-cols-4 border-t border-[#E1E7DF] bg-white px-2 py-1.5 md:hidden">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);

                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] transition-colors ${
                                active
                                    ? 'bg-[#EAF1EC] font-semibold text-[#125B44]'
                                    : 'font-medium text-gray-500'
                            }`}
                        >
                            <Icon className="h-4 w-4" strokeWidth={2} />
                            <span className="truncate">{item.name}</span>
                        </Link>
                    );
                })}
            </nav>
        </header>
    );
}
