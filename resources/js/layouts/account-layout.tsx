import type { ReactNode } from 'react';
import Footer from '@/components/footer';
import Navbar from '@/components/navbar';

export default function AccountLayout({
    children,
}: {
    children: ReactNode;
    logoHref?: unknown;
}) {
    return (
        <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#F8F9F5] text-foreground dark:bg-background">
            <Navbar />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
                {children}
            </main>
            <Footer />
        </div>
    );
}
