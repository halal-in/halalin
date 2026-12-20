import { Link } from '@inertiajs/react';
import { Lock, Palette, User } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/use-auth';
import { useCurrentUrl } from '@/hooks/use-current-url';
import AccountLayout from '@/layouts/account-layout';
import { cn, toUrl } from '@/lib/utils';
import { home } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profil',
        href: edit(),
        icon: User,
    },
    {
        title: 'Keamanan',
        href: editSecurity(),
        icon: Lock,
    },
    {
        title: 'Tampilan',
        href: editAppearance(),
        icon: Palette,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { user } = useAuth();

    return (
        <AccountLayout logoHref={user?.homeUrl ?? home()}>
            <Heading
                title="Pengaturan akun"
                description="Kelola profil, keamanan, dan tampilan akun Anda."
            />

            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <aside className="w-full lg:w-64 lg:shrink-0">
                    <div className="flex flex-col gap-6 rounded-xl border border-border bg-card p-6">
                        <div className="flex flex-col items-center gap-2 text-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-border bg-[#125B44]/10 font-serif text-2xl font-bold text-[#125B44] dark:bg-[#214436] dark:text-[#D8F3E5]">
                                {(user?.name ?? 'U').slice(0, 2).toUpperCase()}
                            </div>
                            <h2 className="text-base font-semibold text-foreground">
                                {user?.name ?? 'Pengguna'}
                            </h2>
                        </div>

                        <nav
                            className="flex flex-col space-y-1 space-x-0"
                            aria-label="Pengaturan akun"
                        >
                            {sidebarNavItems.map((item, index) => (
                                <Button
                                    key={`${toUrl(item.href)}-${index}`}
                                    size="sm"
                                    variant="ghost"
                                    asChild
                                    className={cn('w-full justify-start gap-2.5', {
                                        'bg-[#125B44]/15 font-semibold text-[#125B44] dark:bg-[#214436] dark:text-[#D8F3E5]': isCurrentOrParentUrl(item.href),
                                    })}
                                >
                                    <Link href={item.href} aria-current={isCurrentOrParentUrl(item.href) ? 'page' : undefined}>
                                        {item.icon && (
                                            <item.icon className="h-4 w-4" />
                                        )}
                                        {item.title}
                                    </Link>
                                </Button>
                            ))}
                        </nav>
                    </div>
                </aside>

                <Separator className="my-2 lg:hidden" />

                <div className="min-w-0 flex-1">
                    <section className="space-y-8">
                        {children}
                    </section>
                </div>
            </div>
        </AccountLayout>
    );
}
