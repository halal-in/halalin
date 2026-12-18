import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Inbox, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { GuardianInbox } from '@/components/pengajuan/guardian/guardian-inbox';
import { GuardianTab } from '@/components/pengajuan/guardian/guardian-tab';
import { IncomingTab } from '@/components/pengajuan/incoming/incoming-tab';
import { SentTab } from '@/components/pengajuan/sent/sent-tab';
import { GuardianWarningBanner } from '@/components/pengajuan/shared/guardian-warning-banner';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { index as directoryIndex } from '@/routes/directory';
import { index } from '@/routes/pengajuan';
import { OnboardingFallback } from '@/components/onboarding-fallback';
import type { PengajuanIndexProps } from '@/types/pengajuan';

const triggerClass =
    'inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:border data-[state=active]:border-border/60 data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-xs sm:text-sm';

export default function PengajuanIndex() {
    const {
        role,
        tab,
        incoming,
        sent,
        hasGuardian,
        linkedGuardian,
        guardianInvitations,
        guardianSearchResults,
        guardianQuery,
        incomingGuardianInvitations,
        guardianCapacity,
        accountContext,
        onboarding,
    } = usePage<PengajuanIndexProps>().props;

    const [invitingGuardian, setInvitingGuardian] = useState(
        guardianQuery !== '',
    );

    if (role === 'guardian') {
        return (
            <>
                <Head title="Undangan pendampingan" />
                {onboarding && incomingGuardianInvitations.length === 0 && (
                    <div className="mx-auto mb-4 w-full max-w-6xl">
                        <OnboardingFallback
                            prompt={onboarding}
                            purpose="untuk menerima undangan pendampingan."
                        />
                    </div>
                )}
                <GuardianInbox
                    invitations={incomingGuardianInvitations}
                    capacity={guardianCapacity}
                />
            </>
        );
    }

    const handleTabChange = (value: string) => {
        if (value !== 'wali') {
            setInvitingGuardian(false);
        }
        router.get(
            index({ query: { tab: value } }).url,
            {},
            { preserveScroll: true, preserveState: true },
        );
    };

    // Only while there is nothing of the member's own to show.
    const blocked =
        onboarding && incoming.length === 0 && sent.length === 0 ? (
            <OnboardingFallback
                prompt={onboarding}
                purpose="untuk mengirim dan menerima pengajuan."
            />
        ) : null;

    const showWarningBanner = !(tab === 'wali' && invitingGuardian);

    return (
        <>
            <Head title="Pengajuan" />

            <div className="mx-auto w-full max-w-6xl text-foreground">
                <PageHeader
                    eyebrow="Pusat Pengajuan"
                    title="Pengajuan"
                    subtitle="Kelola ta’aruf dan undangan wali pendamping di satu tempat."
                    action={
                        <Link
                            href={directoryIndex().url}
                            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                        >
                            <span>Ajukan ta’aruf</span>
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    }
                />

                {showWarningBanner && (
                    <GuardianWarningBanner hasGuardian={hasGuardian} />
                )}

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <Tabs
                        value={tab}
                        onValueChange={handleTabChange}
                        className="gap-5 lg:col-span-8"
                    >
                        <TabsList className="h-auto w-fit flex-wrap justify-start gap-1 rounded-2xl border border-border/60 bg-muted p-1">
                            <TabsTrigger value="masuk" className={triggerClass}>
                                <Inbox className="h-4 w-4" />
                                <span>Ta’aruf masuk · {incoming.length}</span>
                            </TabsTrigger>
                            <TabsTrigger
                                value="terkirim"
                                className={triggerClass}
                            >
                                <ArrowRight className="h-4 w-4" />
                                <span>Ta’aruf terkirim · {sent.length}</span>
                            </TabsTrigger>
                            <TabsTrigger value="wali" className={triggerClass}>
                                <ShieldCheck className="h-4 w-4" />
                                <span>Wali pendamping</span>
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="masuk">
                            {blocked ?? <IncomingTab interests={incoming} />}
                        </TabsContent>
                        <TabsContent value="terkirim">
                            {blocked ?? <SentTab interests={sent} />}
                        </TabsContent>
                        <TabsContent value="wali">
                            <GuardianTab
                                linkedGuardian={linkedGuardian}
                                invitations={guardianInvitations}
                                searchResults={guardianSearchResults}
                                searchQuery={guardianQuery}
                                accountContext={accountContext}
                                inviting={invitingGuardian}
                                onInvitingChange={setInvitingGuardian}
                            />
                        </TabsContent>
                    </Tabs>

                    <aside className="lg:col-span-4">
                        {tab === 'wali' ? (
                            <InfoCard
                                icon={ShieldCheck}
                                title="Pendampingan wali"
                                description="Undangan hanya dapat dikirim ke akun berperan Wali. Akun terhubung setelah wali menerima undangan Anda."
                            />
                        ) : (
                            <InfoCard
                                icon={Lock}
                                title="Satu proses dalam satu waktu"
                                description="Anda hanya dapat mengajukan ta’aruf kepada satu calon lawan jenis. Pengajuan lain dikunci sejak pengiriman sampai proses selesai atau ditolak."
                            />
                        )}
                    </aside>
                </div>
            </div>
        </>
    );
}
