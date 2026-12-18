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
        <div className="flex min-h-dvh w-full flex-col bg-background text-foreground">
            <Navbar />
            {/* A page marked data-center-page is centred in the remaining height. */}
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 has-data-center-page:flex has-data-center-page:flex-col has-data-center-page:justify-center sm:px-6 sm:py-12">
                {children}
            </main>
            <Footer />
        </div>
    );
}
