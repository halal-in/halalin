import { router } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    Clock,
    KeyRound,
    Mail,
    Plus,
    Search,
    ShieldCheck,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CodeInvitationPanel } from '@/components/pengajuan/guardian/code-invitation-panel';
import { formatShortDate } from '@/components/pengajuan/shared/format-date';
import {
    StatusBadge,
    type StatusBadgeTone,
} from '@/components/pengajuan/shared/status-badge';
import { Button } from '@/components/ui/button';
import { index as pengajuanIndex } from '@/routes/pengajuan';
import wali from '@/routes/pengajuan/wali';
import type {
    GuardianInvitationStatus,
    GuardianSearchResult,
    LinkedGuardian,
    SentGuardianInvitation,
} from '@/types/pengajuan';

interface GuardianTabProps {
    linkedGuardian: LinkedGuardian | null;
    invitations: SentGuardianInvitation[];
    searchResults: GuardianSearchResult[];
    searchQuery: string;
    accountContext: string;
    inviting: boolean;
    onInvitingChange: (value: boolean) => void;
}

const invitationBadgeMap: Record<
    GuardianInvitationStatus,
    { label: string; tone: StatusBadgeTone; icon: typeof Clock }
> = {
    pending: { label: 'Menunggu jawaban', tone: 'waiting', icon: Clock },
    accepted: { label: 'Diterima', tone: 'success', icon: Check },
    declined: { label: 'Ditolak', tone: 'danger', icon: X },
};

export function GuardianTab({
    linkedGuardian,
    invitations,
    searchResults,
    searchQuery,
    accountContext,
    inviting,
    onInvitingChange,
}: GuardianTabProps) {
    const [inviteMethod, setInviteMethod] = useState<'direct' | 'code'>(
        'direct',
    );
    const [query, setQuery] = useState(searchQuery);
    const [submittingId, setSubmittingId] = useState<number | null>(null);
    const [cancellingId, setCancellingId] = useState<number | null>(null);

    const handleSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.get(
            pengajuanIndex({
                query: { tab: 'wali', q: query.trim() || undefined },
            }).url,
            {},
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleSendDirectInvitation = (guardianId: number) => {
        setSubmittingId(guardianId);
        router.post(
            wali.store().url,
            { guardian_id: guardianId },
            {
                preserveScroll: true,
                onFinish: () => setSubmittingId(null),
                onSuccess: () => onInvitingChange(false),
            },
        );
    };

    const handleCancelInvitation = (invitationId: number) => {
        setCancellingId(invitationId);
        router.delete(wali.cancel(invitationId).url, {
            preserveScroll: true,
            onFinish: () => setCancellingId(null),
        });
    };

    if (inviting) {
        return (
            <section className="space-y-4">
                <div className='flex justify-between items-center'>
                    <button
                        type="button"
                        onClick={() => onInvitingChange(false)}
                        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground me-2"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Kembali ke riwayat</span>
                    </button>

                    <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-border/60 bg-muted p-1">
                        <button
                            type="button"
                            onClick={() => setInviteMethod('direct')}
                            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                                inviteMethod === 'direct'
                                    ? 'bg-card text-primary shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <Search className="h-3.5 w-3.5" />
                            <span>Cari akun wali</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setInviteMethod('code')}
                            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                                inviteMethod === 'code'
                                    ? 'bg-card text-primary shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Kode undangan</span>
                        </button>
                    </div>
                </div>

                {inviteMethod === 'direct' ? (
                    <div className="space-y-4">
                        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                            <h2 className="text-lg font-bold tracking-tight text-foreground">
                                Cari wali pendamping
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Cari berdasarkan nama atau alamat email. Hanya
                                akun dengan peran Wali yang ditampilkan.
                            </p>

                            <form
                                onSubmit={handleSearch}
                                className="mt-4 flex flex-col gap-2.5 sm:flex-row"
                            >
                                <div className="relative flex-1">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <input
                                        type="search"
                                        value={query}
                                        onChange={(event) =>
                                            setQuery(event.target.value)
                                        }
                                        placeholder="Nama atau email wali"
                                        className="h-11 w-full rounded-xl border border-border bg-background pr-4 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30 focus:outline-none"
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    className="h-11 shrink-0 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                                >
                                    Cari wali
                                </Button>
                            </form>
                        </div>

                        {searchQuery !== '' && (
                            <div className="space-y-3">
                                <p className="text-xs font-medium text-muted-foreground">
                                    {searchResults.length} akun wali ditemukan
                                </p>

                                {searchResults.length === 0 ? (
                                    <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
                                        Tidak ada akun wali yang cocok dengan “
                                        {searchQuery}”.
                                    </div>
                                ) : (
                                    searchResults.map((guardian) => {
                                        const isPending =
                                            guardian.invitationStatus ===
                                            'pending';
                                        const isLinked = guardian.isLinked;

                                        return (
                                            <article
                                                key={guardian.id}
                                                className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
                                            >
                                                <div className="flex min-w-0 items-center gap-3.5">
                                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                                        <ShieldCheck
                                                            className="h-5 w-5"
                                                            strokeWidth={1.8}
                                                        />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <h3 className="truncate text-sm font-bold text-foreground sm:text-base">
                                                            {guardian.name}
                                                        </h3>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {guardian.email}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-2.5 self-start sm:self-center">
                                                    <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                                                        Wali
                                                    </span>

                                                    {isLinked ? (
                                                        <StatusBadge
                                                            label="Terhubung"
                                                            tone="success"
                                                            icon={Check}
                                                        />
                                                    ) : isPending ? (
                                                        <StatusBadge
                                                            label="Undangan terkirim"
                                                            tone="neutral"
                                                            icon={Clock}
                                                        />
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={
                                                                submittingId ===
                                                                guardian.id
                                                            }
                                                            onClick={() =>
                                                                handleSendDirectInvitation(
                                                                    guardian.id,
                                                                )
                                                            }
                                                            className="rounded-xl border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted sm:text-sm"
                                                        >
                                                            <Mail className="h-3.5 w-3.5" />
                                                            <span>
                                                                {submittingId ===
                                                                guardian.id
                                                                    ? 'Mengirim…'
                                                                    : 'Kirim undangan'}
                                                            </span>
                                                        </Button>
                                                    )}
                                                </div>
                                            </article>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <CodeInvitationPanel accountContext={accountContext} />
                )}
            </section>
        );
    }

    return (
        <section className="space-y-4">
            {linkedGuardian && (
                <article className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-secondary/60 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-primary">
                                Wali pendamping aktif
                            </p>
                            <h3 className="truncate text-sm font-bold text-foreground sm:text-base">
                                {linkedGuardian.name}
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">
                                {linkedGuardian.email}
                                {linkedGuardian.acceptedAt &&
                                    ` · Terhubung ${formatShortDate(linkedGuardian.acceptedAt)}`}
                            </p>
                        </div>
                    </div>
                    <StatusBadge
                        label="Terhubung"
                        tone="success"
                        icon={Check}
                    />
                </article>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h2 className="text-lg font-bold tracking-tight text-foreground">
                        Undangan wali terkirim
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        Lihat status undangan yang pernah Anda kirim kepada
                        wali.
                    </p>
                </div>
                <Button
                    type="button"
                    onClick={() => {
                        setInviteMethod('direct');
                        onInvitingChange(true);
                    }}
                    className="shrink-0 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                    <Plus className="h-4 w-4" />
                    <span>Ajukan wali pendamping</span>
                </Button>
            </div>

            {invitations.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-foreground">
                        Belum ada undangan wali terkirim
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                        Cari akun wali atau buat kode undangan untuk terhubung
                        dengan pendamping Anda.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                        <Button
                            type="button"
                            onClick={() => {
                                setInviteMethod('direct');
                                onInvitingChange(true);
                            }}
                            className="rounded-xl bg-primary text-primary-foreground hover:opacity-90"
                        >
                            <Search className="h-4 w-4" />
                            <span>Cari akun wali</span>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setInviteMethod('code');
                                onInvitingChange(true);
                            }}
                            className="rounded-xl"
                        >
                            <KeyRound className="h-4 w-4" />
                            <span>Gunakan kode undangan</span>
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    {invitations.map((invitation) => {
                        const badge = invitationBadgeMap[invitation.status];
                        const sentDate = formatShortDate(invitation.createdAt);

                        return (
                            <article
                                key={invitation.id}
                                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="flex min-w-0 items-center gap-3.5">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                                        <ShieldCheck
                                            className="h-5 w-5"
                                            strokeWidth={1.8}
                                        />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="truncate text-sm font-bold text-foreground sm:text-base">
                                            {invitation.guardianName}
                                        </h3>
                                        {sentDate && (
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                Dikirim {sentDate}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                                    <StatusBadge
                                        label={badge.label}
                                        tone={badge.tone}
                                        icon={badge.icon}
                                    />
                                    {invitation.status === 'pending' && (
                                        <button
                                            type="button"
                                            disabled={
                                                cancellingId === invitation.id
                                            }
                                            onClick={() =>
                                                handleCancelInvitation(
                                                    invitation.id,
                                                )
                                            }
                                            className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-danger hover:text-danger-foreground disabled:opacity-50"
                                        >
                                            {cancellingId === invitation.id
                                                ? 'Membatalkan…'
                                                : 'Batalkan'}
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            <div className="pt-1">
                <button
                    type="button"
                    onClick={() => {
                        setInviteMethod('code');
                        onInvitingChange(true);
                    }}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-primary hover:underline sm:text-sm"
                >
                    <KeyRound className="h-4 w-4" />
                    <span>Kelola atau salin kode undangan pendamping</span>
                </button>
            </div>
        </section>
    );
}
