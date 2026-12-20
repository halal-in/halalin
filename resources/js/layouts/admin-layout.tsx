import type { ReactNode } from 'react';
import { AdminHeader } from '@/components/admin/admin-header';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { DeviceGate } from '@/components/admin/device-gate';

/** Signed-in moderator pages. Desktop only: phones/tablets get the DeviceGate. */
export default function AdminLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-porcelain font-jakarta text-ink antialiased">
            <DeviceGate />
            <div className="admin-desktop-only">
                <AdminSidebar />
                <div className="pl-66">
                    <AdminHeader />
                    <main className="mx-auto max-w-[1440px] px-5 py-6 xl:px-8 xl:py-7">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
