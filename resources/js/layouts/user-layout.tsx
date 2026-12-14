import Footer from '@/components/footer';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import Navbar from '@/components/navbar';

export default function UserLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#F8F9F5]">
            <Navbar />
            <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-20 lg:py-10">
                {children}
            </main>
            <Footer />
        </div>
    );
}
