import { Link, router } from '@inertiajs/react';
import { toast } from 'sonner';
import {
    HeartHandshake,
    MessageSquare,
    PauseCircle,
    PlayCircle,
    ShieldAlert,
    Sparkles,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface DynamicActionPanelProps {
    interestId: number;
    currentStage: number;
    status: 'LANJUT' | 'JEDA' | 'BERHENTI' | string;
    endReason: string | null;
    isStage4Approved: boolean;
    hasUserApprovedStage4: boolean;
    chatRoom: {
        id: number;
        status: string;
        expires_at: string | null;
    } | null;
}

export default function DynamicActionPanel({
    interestId,
    currentStage,
    status,
    endReason,
    isStage4Approved,
    hasUserApprovedStage4,
    chatRoom,
}: DynamicActionPanelProps) {
    const [showTerminateForm, setShowTerminateForm] = useState(false);
    const [reason, setReason] = useState('');
    const [processing, setProcessing] = useState(false);

    const handleApproveStage4 = () => {
        setProcessing(true);
        router.post(
            `/taaruf/${interestId}/approve-stage4`,
            {},
            {
                onSuccess: () => toast.success('Persetujuan tahap 4 berhasil dikirim.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal menyetujui tahap 4.');
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    const handlePauseToggle = () => {
        setProcessing(true);
        router.post(
            `/taaruf/${interestId}/pause`,
            {},
            {
                onSuccess: () => toast.success('Status jeda ta\'aruf diperbarui.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal memperbarui status jeda.');
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    const handleTerminate = (e: FormEvent) => {
        e.preventDefault();
        if (!reason.trim()) return;

        setProcessing(true);
        router.post(
            `/taaruf/${interestId}/terminate`,
            { end_reason: reason },
            {
                onSuccess: () => {
                    setShowTerminateForm(false);
                    setReason('');
                    toast.success('Ta\'aruf telah dihentikan.');
                },
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal menghentikan ta\'aruf.');
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    if (status === 'BERHENTI') {
        return (
            <div className="rounded-xl border border-danger-foreground/30 bg-danger/70 p-6 shadow-sm">
                <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-danger-foreground" />
                    <div>
                        <h3 className="text-base font-semibold text-danger-foreground">
                            Proses Taaruf Telah Diakhiri
                        </h3>
                        <p className="mt-1 text-sm text-danger-foreground">
                            Semoga Allah memberikan yang terbaik untuk kedua belah pihak.
                        </p>
                        {endReason && (
                            <div className="mt-3 rounded-lg border border-danger-foreground/30 bg-card p-3 text-sm text-foreground">
                                <span className="font-medium text-foreground">
                                    Alasan:{' '}
                                </span>
                                {endReason}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">
                Aksi & Langkah Lanjutan
            </h2>

            {/* Tahap 2 & 3: Pintasan ke Ruang Obrolan */}
            {(currentStage === 2 || currentStage === 3) && chatRoom && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/30 bg-secondary/60 p-4">
                    <div>
                        <p className="text-sm font-semibold text-primary">
                            Ruang Obrolan Taaruf Tersedia
                        </p>
                        {chatRoom.expires_at && (
                            <p className="text-xs text-primary">
                                Berlaku hingga:{' '}
                                {new Date(chatRoom.expires_at).toLocaleDateString('id-ID')}
                            </p>
                        )}
                    </div>

                    <Link
                        href={`/chat/${chatRoom.id}`}
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                    >
                        <MessageSquare className="h-4 w-4" />
                        Masuk ke Ruang Obrolan
                    </Link>
                </div>
            )}

            {/* Tahap 4: Persetujuan Khithbah atau Ucapan Selamat */}
            {currentStage === 4 && (
                <>
                    {isStage4Approved ? (
                        <div className="rounded-lg border border-primary/30 bg-secondary p-5">
                            <div className="flex items-start gap-3">
                                <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
                                <div>
                                    <h3 className="text-base font-bold text-primary">
                                        Alhamdulillah, Khithbah Telah Disepakati!
                                    </h3>
                                    <p className="mt-1 text-sm text-primary">
                                        Keempat pihak (kedua calon dan kedua wali) telah
                                        memberikan persetujuan. Semoga Allah melancarkan
                                        langkah menuju jenjang pernikahan yang berkah.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-warning-foreground/30 bg-warning/60 p-4">
                            <div>
                                <p className="text-sm font-semibold text-warning-foreground">
                                    Finalisasi Tahap 4 — Menuju Khithbah
                                </p>
                                <p className="text-xs text-warning-foreground">
                                    {hasUserApprovedStage4
                                        ? 'Kamu sudah menyetujui. Menunggu persetujuan pihak lainnya.'
                                        : 'Konfirmasi kesediaanmu untuk melangkah ke jenjang Khithbah.'}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleApproveStage4}
                                disabled={
                                    processing ||
                                    hasUserApprovedStage4 ||
                                    status !== 'LANJUT'
                                }
                                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <HeartHandshake className="h-4 w-4" />
                                {hasUserApprovedStage4
                                    ? 'Sudah Disetujui'
                                    : 'Setujui Lanjut ke Khithbah'}
                            </button>
                        </div>
                    )}
                </>
            )}

            {/* Aksi Jeda & Akhiri Taaruf */}
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <button
                    type="button"
                    onClick={handlePauseToggle}
                    disabled={processing}
                    className="inline-flex items-center gap-2 rounded-lg border border-warning-foreground/30 bg-warning px-4 py-2 text-sm font-medium text-warning-foreground transition hover:bg-warning disabled:opacity-50"
                >
                    {status === 'JEDA' ? (
                        <>
                            <PlayCircle className="h-4 w-4" />
                            Lanjutkan Taaruf
                        </>
                    ) : (
                        <>
                            <PauseCircle className="h-4 w-4" />
                            Jeda Sementara
                        </>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setShowTerminateForm((prev) => !prev)}
                    disabled={processing}
                    className="inline-flex items-center gap-2 rounded-lg border border-danger-foreground/30 bg-card px-4 py-2 text-sm font-medium text-danger-foreground transition hover:bg-danger disabled:opacity-50"
                >
                    Akhiri Taaruf
                </button>
            </div>

            {showTerminateForm && (
                <form
                    onSubmit={handleTerminate}
                    className="space-y-3 rounded-lg border border-danger-foreground/30 bg-danger/40 p-4"
                >
                    <label className="block text-sm font-medium text-foreground">
                        Alasan Mengakhiri Taaruf (Wajib diisi dengan santun)
                    </label>
                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        required
                        placeholder="Tuliskan alasan dengan bahasa yang baik dan santun..."
                        className="w-full rounded-lg border border-input p-2.5 text-sm focus:border-rose-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setShowTerminateForm(false)}
                            className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing || !reason.trim()}
                            className="rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                            Konfirmasi Akhiri
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}