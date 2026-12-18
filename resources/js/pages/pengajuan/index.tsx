import { Head, router, usePage } from "@inertiajs/react";
import { Lock } from "lucide-react";
import { OnboardingFallback } from "@/components/onboarding-fallback";
import { IncomingTab } from "@/components/pengajuan/incoming/incoming-tab";
import { SentTab } from "@/components/pengajuan/sent/sent-tab";
import { GuardianWarningBanner } from "@/components/pengajuan/shared/guardian-warning-banner";
import { InfoCard } from "@/components/pengajuan/shared/info-card";
import { PageHeader } from "@/components/pengajuan/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { index } from "@/routes/pengajuan";
import type { PengajuanIndexProps } from "@/types/pengajuan";

const triggerClass =
    "h-full rounded-xl text-muted-foreground data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-primary";

export default function PengajuanIndex() {
    const { tab, incoming, sent, hasActiveProcess, hasGuardian, auth } =
        usePage<PengajuanIndexProps & { auth?: { user?: { email_verified_at?: string | null } } }>().props;

    const handleTabChange = (value: string) => {
        router.get(
            index({ query: { tab: value } }).url,
            {},
            { preserveScroll: true, preserveState: true },
        );
    };

    if (!auth?.user?.email_verified_at) {
        return (
            <>
                <Head title="Pengajuan ta’aruf" />
                <div className="mx-auto w-full max-w-2xl py-8 text-foreground">
                    <OnboardingFallback
                        title="Lengkapi Data Verifikasi Anda"
                        description="Lengkapi profil, verifikasi identitas, dan siapkan CV Anda sebelum mengirim atau menerima pengajuan."
                    />
                </div>
            </>
        );
    }

    return (
        <>
            <Head title="Pengajuan ta’aruf" />

            <div className="mx-auto w-full max-w-6xl text-foreground">
                <PageHeader
                    eyebrow={
                        tab === "masuk"
                            ? "Pengajuan masuk"
                            : "Pengajuan terkirim"
                    }
                    title="Pengajuan ta’aruf"
                    subtitle={
                        tab === "masuk"
                            ? "Tanggapi dengan tenang dan saling ridha."
                            : "Pantau satu langkah ikhtiar Anda."
                    }
                />

                <GuardianWarningBanner hasGuardian={hasGuardian} />

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <Tabs
                        value={tab}
                        onValueChange={handleTabChange}
                        className="gap-5 lg:col-span-8"
                    >
                        <TabsList className="h-12 w-full rounded-2xl bg-muted p-1 sm:w-96">
                            <TabsTrigger value="masuk" className={triggerClass}>
                                Masuk · {incoming.length}
                            </TabsTrigger>
                            <TabsTrigger
                                value="terkirim"
                                className={triggerClass}
                            >
                                Terkirim · {sent.length}
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="masuk">
                            <IncomingTab interests={incoming} />
                        </TabsContent>
                        <TabsContent value="terkirim">
                            <SentTab interests={sent} />
                        </TabsContent>
                    </Tabs>

                    <aside className="lg:col-span-4">
                        {hasActiveProcess ? (
                            <InfoCard
                                icon={Lock}
                                title="Pencarian calon lain dikunci"
                                description="Tidak bisa mengirim atau menerima pengajuan lain sampai proses ini selesai atau ditolak."
                            />
                        ) : (
                            <InfoCard
                                title="Satu proses ta’aruf dalam satu waktu"
                                description="Jika satu pengajuan diterima, pengajuan calon lainnya dikunci sampai proses selesai atau ditolak."
                            />
                        )}
                    </aside>
                </div>
            </div>
        </>
    );
}
