import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Lock } from 'lucide-react';
import { useState } from 'react';
import { approve, pause } from '@/routes/guardian/interests';
import type {
    ApprovalPartyStatus,
    GuardianInterestItem,
} from '@/types/guardian';

interface FourPartyApprovalCardProps {
    interest: GuardianInterestItem;
}

interface PartyRow {
    label: string;
    role: string;
    status: ApprovalPartyStatus;
    isCurrentUser: boolean;
}

export function FourPartyApprovalCard({
    interest,
}: FourPartyApprovalCardProps) {
    const [submitting, setSubmitting] = useState(false);

    const isSenderSide = interest.guardian_side === 'sender';
    const senderName = isSenderSide
        ? interest.ward.name
        : interest.counterpart.name;
    const receiverName = isSenderSide
        ? interest.counterpart.name
        : interest.ward.name;

    const parties: PartyRow[] = [
        {
            label: senderName,
            role: 'Calon pengaju',
            status: interest.approvals.sender,
            isCurrentUser: false,
        },
        {
            label: receiverName,
            role: 'Calon penerima',
            status: interest.approvals.receiver,
            isCurrentUser: false,
        },
        {
            label: isSenderSide ? 'Anda (Wali Pengaju)' : 'Wali Pengaju',
            role: isSenderSide ? 'Wali pengaju · Anda' : 'Wali pengaju',
            status: interest.approvals.sender_guardian,
            isCurrentUser: isSenderSide,
        },
        {
            label: !isSenderSide ? 'Anda (Wali Penerima)' : 'Wali Penerima',
            role: !isSenderSide ? 'Wali penerima · Anda' : 'Wali penerima',
            status: interest.approvals.receiver_guardian,
            isCurrentUser: !isSenderSide,
        },
    ];

    const approvedCount = parties.filter((p) => p.status.approved).length;
    const progressPercent = (approvedCount / 4) * 100;

    const handleApprove = () => {
        setSubmitting(true);
        router.post(
            approve(interest.id).url,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Persetujuan berhasil disimpan.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal menyimpan persetujuan.');
                },
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handlePause = () => {
        setSubmitting(true);
        router.post(
            pause(interest.id).url,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Status jeda berhasil diperbarui.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal memperbarui status jeda.');
                },
                onFinish: () => setSubmitting(false),
            },
        );
    };

    return (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Kolom Kiri: Progress & Daftar 4 Pihak */}
            <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 lg:col-span-8">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="font-serif text-xl font-semibold text-heading">
                        Persetujuan bersama
                    </h2>
                    <span className="shrink-0 text-sm font-semibold text-primary">
                        {approvedCount} dari 4
                    </span>
                </div>

                {/* Progress Bar */}
                <div
                    role="progressbar"
                    aria-label="Persetujuan diterima"
                    aria-valuenow={approvedCount}
                    aria-valuemin={0}
                    aria-valuemax={4}
                    className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border"
                >
                    <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>

                {/* List 4 Pihak */}
                <div className="mt-6 space-y-3">
                    {parties.map((party, idx) => {
                        const isWaitingHighlight =
                            !party.status.approved && party.isCurrentUser;

                        return (
                            <div
                                key={idx}
                                className={`flex flex-col gap-2 rounded-xl px-3 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 ${
                                    isWaitingHighlight
                                        ? 'border border-warning-foreground/30 bg-warning'
                                        : 'border border-transparent bg-transparent'
                                }`}
                            >
                                <div className="flex items-center gap-3.5">
                                    {party.status.approved ? (
                                        <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                                    ) : (
                                        <Clock className="h-5 w-5 shrink-0 text-warning-foreground" />
                                    )}
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            {party.label}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {party.role}
                                        </p>
                                    </div>
                                </div>

                                <span
                                    className={`text-xs font-medium ${
                                        party.status.approved
                                            ? 'text-primary'
                                            : 'text-warning-foreground'
                                    }`}
                                >
                                    {party.status.approved
                                        ? (party.status.approved_at ?? 'Setuju')
                                        : 'Menunggu'}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Kolom Kanan: Info Box & Tombol Restu */}
            <div className="space-y-4 lg:col-span-4">
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary p-5 text-sm leading-relaxed text-foreground">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p>
                        {interest.current_stage >= 4
                            ? 'Berkas dan tahapan khithbah dibuka setelah kedua calon dan kedua wali menyetujui.'
                            : 'Ruang obrolan terarah dibuka setelah kedua calon dan kedua wali menyetujui.'}
                    </p>
                </div>

                {!interest.has_guardian_approved &&
                ((interest.current_stage === 1 &&
                    interest.status === 'JEDA') ||
                    (interest.current_stage === 4 &&
                        interest.status === 'LANJUT')) ? (
                    <div className="space-y-3 pt-1">
                        <p className="text-xs leading-relaxed text-muted-foreground">
                            Persetujuan Anda diperlukan untuk melanjutkan
                            proses. Musyawarahkan dengan keluarga sebelum
                            memutuskan.
                        </p>

                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleApprove}
                            className="w-full cursor-pointer rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                        >
                            {submitting
                                ? 'Menyimpan...'
                                : interest.current_stage >= 4
                                  ? 'Setujui lanjut ke khithbah'
                                  : 'Berikan restu & setujui'}
                        </button>

                        <div className="text-center">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handlePause}
                                className="cursor-pointer text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                            >
                                Minta waktu musyawarah keluarga
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-2xl border border-border bg-card p-5 text-xs text-muted-foreground">
                        {interest.status === 'BERHENTI'
                            ? 'Sesi ta’aruf ini telah dihentikan.'
                            : interest.has_guardian_approved
                              ? 'Restu Anda sebagai Wali telah tercatat.'
                              : 'Sesi sedang dijeda. Lanjutkan sesi terlebih dahulu untuk memberikan persetujuan.'}
                    </div>
                )}
            </div>
        </div>
    );
}
