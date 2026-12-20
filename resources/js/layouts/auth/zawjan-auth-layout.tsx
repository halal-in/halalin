import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

export default function ZawjanAuthLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <div className="zawjan-auth min-h-dvh bg-background text-foreground">
            <div className="mx-auto grid min-h-dvh max-w-6xl lg:grid-cols-2">
                <div className="top-0 hidden min-h-dvh flex-col justify-between gap-10 self-start bg-feature p-10 text-white lg:flex lg:[@media(min-height:30rem)]:sticky">
                    <Link
                        href={home()}
                        className="inline-flex w-fit items-center rounded-[12px] focus-visible:ring-[3px] focus-visible:ring-white/40 focus-visible:outline-none"
                    >
                        <BrandLogo theme="dark" tagline className="h-20" />
                    </Link>
                    <div>
                        <p className="font-serif text-4xl leading-tight text-white">
                            Saling mengenal, dengan tenang.
                        </p>
                        <p className="mt-3 text-white/75">
                            Hangat · Terjaga · Terarah
                        </p>
                    </div>
                    <p className="text-sm text-white/80">
                        Zawjan tidak melangsungkan akad nikah dan bukan layanan
                        KUA.
                    </p>
                </div>

                <main
                    id="main"
                    className="flex min-w-0 flex-col px-4 py-8 sm:px-8 lg:justify-center lg:px-14 lg:py-12"
                >
                    <Link
                        href={home()}
                        className="mb-8 inline-flex w-fit items-center rounded-[12px] focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none lg:hidden"
                    >
                        <BrandLogo className="h-9" />
                    </Link>
                    <div className="mx-auto w-full max-w-md">{children}</div>
                </main>
            </div>
        </div>
    );
}
