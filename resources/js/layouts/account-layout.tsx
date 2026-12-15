import { Form, Link, router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { dashboard, home, logout } from '@/routes';

export default function AccountLayout({
    children,
    logoHref = home(),
}: {
    children: ReactNode;
    logoHref?: ReturnType<typeof home>;
}) {
    return (
        <div className="min-h-screen bg-[#f8f9f5] text-foreground dark:bg-background">
            <header className="border-b bg-card">
                <nav
                    aria-label="Navigasi akun"
                    className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 sm:px-6"
                >
                    <Link
                        href={logoHref}
                        className="font-serif text-2xl font-semibold text-emerald-900 dark:text-emerald-200"
                    >
                        Zawjan
                    </Link>
                    <div className="flex items-center gap-2">
                        <Button asChild variant="ghost">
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
