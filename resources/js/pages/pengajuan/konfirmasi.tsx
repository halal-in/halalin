import { Head } from '@inertiajs/react';
import { PageHeader } from '@/components/pengajuan/shared/page-header';

// Placeholder Fase 0: UI final dikerjakan di Fase 1 (B).
export default function PengajuanKonfirmasi() {
    return (
        <>
            <Head title="Konfirmasi pengajuan" />

            <div className="mx-auto w-full max-w-6xl text-[#1E322B]">
                <PageHeader
                    eyebrow="Konfirmasi pengajuan"
                    title="Mulai dengan niat yang baik."
                    subtitle="Periksa calon dan pesan sebelum mengirim."
                />
            </div>
        </>
    );
}
