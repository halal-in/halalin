import { Form, Link, router, usePage } from '@inertiajs/react';
import {
    IdCard,
    LayoutGrid,
    Lock,
    MessageSquareText,
    ShieldAlert,
    ShieldCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { chat, dashboard, home, logout } from '@/routes';
import { portal } from '@/routes/guardian';

export default function AccountLayout({
    children,
    logoHref = home(),
}: {
    children: ReactNode;
    logoHref?: ReturnType<typeof home>;
}) {
    const { url } = usePage();
    const currentPath = url.split(/[?#]/, 1)[0];

    const navLinks = [
        { label: 'Dasbor', href: dashboard().url, icon: LayoutGrid },
        { label: 'Verifikasi KYC', href: '/verifikasi', icon: IdCard },
        { label: 'Privasi & Foto', href: '/privasi', icon: Lock },
        { label: 'Keamanan', href: '/keamanan', icon: ShieldAlert },
        { label: 'Obrolan', href: chat().url, icon: MessageSquareText },
        { label: 'Portal Wali', href: portal().url, icon: ShieldCheck },
    ];

    return (
        <div className="min-h-screen bg-[#f8f9f5] text-foreground dark:bg-background">
            <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
                <nav
                    aria-label="Navigasi akun"
                    className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6"
                >
                    <Link
                        href={logoHref}
                        className="font-serif text-2xl font-bold tracking-tight text-[#125B44]"
                    >
                        Zawjan
                    </Link>

                    <div className="hidden flex-wrap items-center gap-1 lg:flex">
                        {navLinks.map((item) => {
                            const Icon = item.icon;
                            const active =
                                currentPath === item.href ||
                                currentPath.startsWith(`${item.href}/`);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                                        active
                                            ? 'bg-[#EAF1EC] font-semibold text-[#125B44]'
                                            : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-[#125B44]'
                                    }`}
                                >
                                    <Icon
                                        className={`h-4 w-4 ${active ? 'text-[#125B44]' : 'text-slate-500'}`}
                                    />
                                    <span>{item.label}</span>
                                </Link>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-2">
                        <Button asChild variant="ghost" className="lg:hidden">
                            <Link href={dashboard()}>Dasbor</Link>
                        </Button>
                        <Form
                            {...logout.form()}
                            onBefore={() => router.flushAll()}
                        >
                            <Button type="submit" variant="outline">
                                Keluar
                            </Button>
                        </Form>
                    </div>
                </nav>
            </header>
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
                {children}
            </main>
        </div>
    );
}
