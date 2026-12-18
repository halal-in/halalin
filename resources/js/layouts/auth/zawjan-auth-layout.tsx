import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

function ZawjanWordmark({
    className,
    inverse = false,
}: {
    className?: string;
    inverse?: boolean;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight',
                inverse ? 'text-white' : 'text-heading',
                className,
            )}
        >
            <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
                <rect
                    width="32"
                    height="32"
                    rx="8"
                    fill="currentColor"
                    className={inverse ? 'text-white/15' : 'text-[#137547]'}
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
        </span>
    );
}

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
                        <ZawjanWordmark inverse />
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
                        <ZawjanWordmark />
                    </Link>
                    <div className="mx-auto w-full max-w-md">{children}</div>
                </main>
            </div>
        </div>
    );
}
