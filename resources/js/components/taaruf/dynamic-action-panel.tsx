import { Link, router } from '@inertiajs/react';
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
            { onFinish: () => setProcessing(false) },
        );
    };

    const handlePauseToggle = () => {
        setProcessing(true);
        router.post(
            `/taaruf/${interestId}/pause`,
            {},
            { onFinish: () => setProcessing(false) },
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
                },
                onFinish: () => setProcessing(false),
            },
        );
    };

    if (status === 'BERHENTI') {
        return (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 shadow-sm">
                <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                    <div>
                        <h3 className="text-base font-semibold text-rose-900">
                            Proses Taaruf Telah Diakhiri
                        </h3>
                        <p className="mt-1 text-sm text-rose-800">
                            Semoga Allah memberikan yang terbaik untuk kedua belah pihak.
                        </p>
                        {endReason && (
                            <div className="mt-3 rounded-lg border border-rose-200 bg-white p-3 text-sm text-gray-700">
                                <span className="font-medium text-gray-900">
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
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
                Aksi & Langkah Lanjutan
            </h2>

            {/* Tahap 2 & 3: Pintasan ke Ruang Obrolan */}
            {(currentStage === 2 || currentStage === 3) && chatRoom && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
                    <div>
                        <p className="text-sm font-semibold text-emerald-900">
                            Ruang Obrolan Taaruf Tersedia
                        </p>
                        {chatRoom.expires_at && (
                            <p className="text-xs text-emerald-700">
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
                        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-5">
                            <div className="flex items-start gap-3">
                                <Sparkles className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                                <div>
                                    <h3 className="text-base font-bold text-emerald-900">
                                        Alhamdulillah, Khithbah Telah Disepakati!
                                    </h3>
                                    <p className="mt-1 text-sm text-emerald-800">
                                        Keempat pihak (kedua calon dan kedua wali) telah
                                        memberikan persetujuan. Semoga Allah melancarkan
                                        langkah menuju jenjang pernikahan yang berkah.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
                            <div>
                                <p className="text-sm font-semibold text-amber-900">
                                    Finalisasi Tahap 4 — Menuju Khithbah
                                </p>
                                <p className="text-xs text-amber-800">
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
            <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
                <button
                    type="button"
                    onClick={handlePauseToggle}
                    disabled={processing}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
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
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                >
                    Akhiri Taaruf
                </button>
            </div>

            {showTerminateForm && (
                <form
                    onSubmit={handleTerminate}
                    className="space-y-3 rounded-lg border border-rose-200 bg-rose-50/40 p-4"
                >
                    <label className="block text-sm font-medium text-gray-800">
                        Alasan Mengakhiri Taaruf (Wajib diisi dengan santun)
                    </label>
                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        required
                        placeholder="Tuliskan alasan dengan bahasa yang baik dan santun..."
                        className="w-full rounded-lg border border-gray-300 p-2.5 text-sm focus:border-rose-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setShowTerminateForm(false)}
                            className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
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