import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';

export default function Appearance() {
    return (
        <>
            <Head title="Pengaturan tampilan" />

            <h1 className="sr-only">Pengaturan tampilan</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Tema"
                    description="Pilih tema terang, gelap, atau ikuti pengaturan perangkat."
                />
                <AppearanceTabs />
            </div>
        </>
    );
}
