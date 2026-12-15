import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import {
    ChevronRight,
    Contact,
    Gavel,
    IdCard,
    MessagesSquare,
    KeyRound,
    X,
} from 'lucide-react';
import { AdminButton, SectionLabel } from '@/components/admin/admin-ui';
import { demoAction } from '@/lib/admin-demo';
import type { ManagedUser } from '@/types';

type Props = {
    user: ManagedUser | null;
    onOpenChange: (open: boolean) => void;
    canSanction: boolean;
    onWarn: (user: ManagedUser, reason: string) => void;
    onSuspend: (user: ManagedUser, reason: string, days: number) => void;
};

const suspendDays = [3, 7, 14, 30];

const quickActions = [
    { label: "Lihat Log Chat Ta'aruf yang Didampingi", icon: MessagesSquare },
    { label: 'Verifikasi Riwayat Telepon Wali', icon: Contact },
    { label: 'Kirim Tautan Reset Kredensial', icon: KeyRound },
];

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-[0.95rem] font-semibold text-slate-800">
                {value}
            </p>
        </div>
    );
}

/** "Ringkasan Pengguna" side panel opened from Manajemen Pengguna. */
export function UserSummarySheet({
    user,
    onOpenChange,
    canSanction,
    onWarn,
    onSuspend,
}: Props) {
    const sanctioned =
        user?.account.status === 'suspended' ||
        user?.account.status === 'banned';
    const [days, setDays] = useState(7);
    // Mounted with key={user.id} by the page, so the reason resets per user.
    const [reason, setReason] = useState('');
    const hasReason = reason.trim() !== '';

    return (
        <Dialog.Root open={user !== null} onOpenChange={onOpenChange}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-brand-deep/30 backdrop-blur-[1px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[440px] flex-col bg-white font-jakarta text-ink shadow-2xl data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
                    {user && (
                        <>
                            <header className="flex items-start gap-3 border-b border-slate-200 bg-porcelain px-6 py-5">
                                <span className="grid size-10 place-items-center rounded-lg bg-brand-deep text-white">
                                    <IdCard className="size-5" />
                                </span>
                                <div className="flex-1">
                                    <Dialog.Title className="font-display text-xl font-semibold text-brand-deep">
                                        Ringkasan Pengguna
                                    </Dialog.Title>
                                    <Dialog.Description className="text-sm font-semibold text-brand">
                                        #{user.code} · {user.name}
                                    </Dialog.Description>
                                </div>
                                <Dialog.Close
                                    aria-label="Tutup ringkasan"
                                    className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800"
                                >
                                    <X className="size-5" />
                                </Dialog.Close>
                            </header>

                            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                                <section className="rounded-xl border border-slate-200 bg-porcelain p-4">
                                    <SectionLabel>Profil Dasar</SectionLabel>
                                    <div className="mt-3 grid grid-cols-2 gap-4">
                                        <Field
                                            label="Kategori Gender"
                                            value={
                                                user.gender === 'ikhwan'
                                                    ? 'Ikhwan'
                                                    : 'Akhwat'
                                            }
                                        />
                                        <Field
                                            label="Usia & Domisili"
                                            value={`${user.age} thn · ${user.city}`}
                                        />
                                    </div>
                                    <div className="mt-4 border-t border-slate-200 pt-4">
                                        <Field
                                            label="Status Saat Ini"
                                            value={`${user.account.label} · ${user.kyc.label}`}
                                        />
                                    </div>
                                </section>

                                <section>
                                    <SectionLabel>
                                        Catatan Peninjauan Terakhir
                                    </SectionLabel>
                                    <p className="mt-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-700">
                                        {user.note}
                                    </p>
                                </section>

                                <section>
                                    <SectionLabel>
                                        Tindakan Cepat Moderator
                                    </SectionLabel>
                                    <ul className="mt-2 space-y-2">
                                        {quickActions.map(
                                            ({ label, icon: Icon }) => (
                                                <li key={label}>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            demoAction(label)
                                                        }
                                                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-porcelain px-4 py-3 text-left text-[0.95rem] text-slate-800 hover:border-slate-300 hover:bg-white"
                                                    >
                                                        <Icon className="size-5 text-brand-deep" />
                                                        <span className="flex-1">
                                                            {label}
                                                        </span>
                                                        <ChevronRight className="size-4 text-slate-500" />
                                                    </button>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                </section>

                                <section className="rounded-xl border border-red-200 bg-red-50/60 p-4">
                                    <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-red-700">
                                        <Gavel className="size-5" />
                                        Tindakan Administratif & Sanksi
                                    </h3>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Penerapan sanksi memerlukan alasan
                                        syar'i/adab tertulis yang tercatat di
                                        log audit.
                                    </p>
                                    {!canSanction && (
                                        <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-slate-600">
                                            Peran Anda tidak memiliki izin
                                            eksekusi sanksi.
                                        </p>
                                    )}
                                    <label className="mt-3 block">
                                        <span className="text-sm font-medium text-slate-800">
                                            Alasan sanksi (wajib)
                                        </span>
                                        <textarea
                                            value={reason}
                                            disabled={!canSanction}
                                            onChange={(e) =>
                                                setReason(e.target.value)
                                            }
                                            placeholder="Misal: meminta nomor WhatsApp di luar ruang pengawasan (#REP-4029)…"
                                            className="mt-1.5 h-20 w-full resize-none rounded-lg border border-red-200 bg-white p-2.5 text-sm placeholder:text-slate-400 focus:border-red-400 focus:ring-4 focus:ring-red-100 focus:outline-none"
                                        />
                                    </label>
                                    <label className="mt-3 flex items-center justify-between gap-3 text-sm text-slate-800">
                                        Lama penangguhan
                                        <select
                                            value={days}
                                            disabled={!canSanction}
                                            onChange={(e) =>
                                                setDays(Number(e.target.value))
                                            }
                                            className="rounded-lg border border-red-200 bg-white px-2 py-1.5 text-sm"
                                        >
                                            {suspendDays.map((d) => (
                                                <option key={d} value={d}>
                                                    {d} hari
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <div className="mt-3 grid grid-cols-2 gap-3">
                                        <AdminButton
                                            disabled={
                                                !canSanction || !hasReason
                                            }
                                            onClick={() => {
                                                onWarn(user, reason.trim());
                                                setReason('');
                                            }}
                                        >
                                            Beri Teguran (SP)
                                        </AdminButton>
                                        <AdminButton
                                            variant="danger"
                                            disabled={
                                                !canSanction ||
                                                sanctioned ||
                                                !hasReason
                                            }
                                            onClick={() => {
                                                onSuspend(
                                                    user,
                                                    reason.trim(),
                                                    days,
                                                );
                                                setReason('');
                                            }}
                                        >
                                            {sanctioned
                                                ? 'Sedang Disanksi'
                                                : 'Tangguhkan Akun'}
                                        </AdminButton>
                                    </div>
                                </section>
                            </div>

                            <footer className="flex items-center justify-between border-t border-slate-200 bg-porcelain px-6 py-4">
                                <Dialog.Close asChild>
                                    <AdminButton>Tutup</AdminButton>
                                </Dialog.Close>
                                <AdminButton
                                    variant="primary"
                                    onClick={() =>
                                        demoAction(
                                            'Lembar audit penuh belum tersedia',
                                        )
                                    }
                                >
                                    Buka Lembar Audit Penuh
                                </AdminButton>
                            </footer>
                        </>
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
