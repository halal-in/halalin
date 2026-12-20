import { router } from '@inertiajs/react';
import { Check, Clock, Mail, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { formatShortDate } from '@/components/pengajuan/shared/format-date';
import { InfoCard } from '@/components/pengajuan/shared/info-card';
import { PageHeader } from '@/components/pengajuan/shared/page-header';
import {
    StatusBadge,
    type StatusBadgeTone,
} from '@/components/pengajuan/shared/status-badge';
import { Button } from '@/components/ui/button';
import wali from '@/routes/pengajuan/wali';
import type {
    GuardianCapacity,
    GuardianInvitationStatus,
    IncomingGuardianInvitation,
} from '@/types/pengajuan';

interface GuardianInboxProps {
    invitations: IncomingGuardianInvitation[];
    capacity: GuardianCapacity | null;
}

const badgeMap: Record<
    GuardianInvitationStatus,
    { label: string; tone: StatusBadgeTone; icon: typeof Clock }
> = {
    pending: { label: 'Menunggu keputusan', tone: 'waiting', icon: Clock },
    accepted: { label: 'Diterima', tone: 'success', icon: Check },
    declined: { label: 'Ditolak', tone: 'danger', icon: X },
};

export function GuardianInbox({ invitations, capacity }: GuardianInboxProps) {
    const [busyId, setBusyId] = useState<number | null>(null);
    const pendingCount = invitations.filter(
        (item) => item.status === 'pending',
    ).length;

    const handleDecision = (id: number, decision: 'accept' | 'decline') => {
        setBusyId(id);
        const target =
            decision === 'accept' ? wali.accept(id).url : wali.decline(id).url;
        router.post(
            target,
            {},
            {
                preserveScroll: true,
                onFinish: () => setBusyId(null),
            },
        );
    };

    return (
        <div className="mx-auto w-full max-w-6xl text-foreground">
            <PageHeader
                eyebrow="Akun Wali / Pengajuan"
                title="Undangan pendampingan"
                subtitle="Tinjau undangan masuk untuk menjadi wali pendamping."
            />

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <section className="space-y-4 lg:col-span-8">
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-foreground">
                            Undangan masuk · {pendingCount}
                        </h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Terima atau tolak permintaan pendampingan yang
                            ditujukan kepada Anda.
                        </p>
                    </div>

                    {invitations.length === 0 ? (
                        <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
                            <p className="text-sm font-semibold text-foreground">
                                Belum ada undangan masuk
                            </p>
                            <p className="mt-1.5 text-sm text-muted-foreground">
                                Permintaan dari calon yang memilih Anda sebagai
                                wali pendamping akan tampil di sini.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {invitations.map((invitation) => {
                                const badge = badgeMap[invitation.status];
                                const invitedDate = formatShortDate(
                                    invitation.createdAt,
                                );
                                const isBusy = busyId === invitation.id;

                                return (
                                    <article
                                        key={invitation.id}
                                        className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                                    >
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="flex min-w-0 items-center gap-3.5">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                                    <Mail
                                                        className="h-5 w-5"
                                                        strokeWidth={1.8}
                                                    />
                                                </span>
                                                <div className="min-w-0">
                                                    <h3 className="truncate text-sm font-bold text-foreground sm:text-base">
                                                        {
                                                            invitation.candidateName
                                                        }
                                                    </h3>
                                                    {invitedDate && (
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            Mengundang Anda pada{' '}
                                                            {invitedDate}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="self-start">
                                                <StatusBadge
                                                    label={badge.label}
                                                    tone={badge.tone}
                                                    icon={badge.icon}
                                                />
                                            </div>
                                        </div>

                                        {invitation.message && (
                                            <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-foreground/90">
                                                {invitation.message}
                                            </p>
                                        )}

                                        {invitation.status === 'pending' && (
                                            <div className="mt-4 flex flex-wrap justify-end gap-2.5">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        handleDecision(
                                                            invitation.id,
                                                            'decline',
                                                        )
                                                    }
                                                    className="rounded-xl border-border bg-background px-4 text-foreground hover:bg-danger hover:text-danger-foreground"
                                                >
                                                    <X className="h-4 w-4" />
                                                    <span>Tolak</span>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    disabled={
                                                        isBusy ||
                                                        (capacity !== null &&
                                                            capacity.available <=
                                                                0)
                                                    }
                                                    onClick={() =>
                                                        handleDecision(
                                                            invitation.id,
                                                            'accept',
                                                        )
                                                    }
                                                    className="rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
                                                >
                                                    <Check className="h-4 w-4" />
                                                    <span>
                                                        {isBusy
                                                            ? 'Memproses…'
                                                            : 'Terima undangan'}
                                                    </span>
                                                </Button>
                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                <aside className="lg:col-span-4">
                    <InfoCard
                        icon={ShieldCheck}
                        title="Sebelum menerima"
                        description="Pastikan Anda mengenal pengirim. Jika belum bersedia mendampingi proses ta’aruf, Anda dapat menolak undangan."
                        footer={
                            capacity ? (
                                <span>
                                    Kapasitas pendampingan: {capacity.used} /{' '}
                                    {capacity.limit} aktif ({capacity.available}{' '}
                                    tersedia)
                                </span>
                            ) : undefined
                        }
                    />
                </aside>
            </div>
        </div>
    );
}
