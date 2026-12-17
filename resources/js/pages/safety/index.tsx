import { Head, Link, router } from '@inertiajs/react';
import {
    Ban,
    Database,
    FileText,
    Flag,
    LockKeyhole,
    Paperclip,
    Unlock,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import {
    ZawjanCallout,
    ZawjanPageHeader,
} from '@/components/brandykeun/zawjan-primitives';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Urgency = 'kritis' | 'tinggi' | 'sedang' | 'rendah';

interface ActivePartner {
    id: number;
    name: string;
    chatRoomId: number | null;
    chatRoomStatus: string | null;
    isBlocked: boolean;
}

interface BlockedUserItem {
    id: number;
    blockedUserId: number;
    name: string;
    reason: string | null;
    blockedAt: string | null;
}

interface ReportItem {
    id: number;
    ticketCode: string;
    reportedName: string;
    category: string;
    otherReason: string | null;
    urgency: Urgency;
    status: string;
    chatRoomId: number | null;
    hasAttachment: boolean;
    attachmentUrl: string | null;
    createdAt: string | null;
}

interface SafetyIndexProps {
    activePartner: ActivePartner | null;
    blockedUsers: BlockedUserItem[];
    reports: ReportItem[];
    flash?: {
        ticket?: string | null;
        success?: string | null;
    };
}

const URGENCY_LABELS: Record<Urgency, string> = {
    kritis: 'Kritis',
    tinggi: 'Tinggi',
    sedang: 'Sedang',
    rendah: 'Rendah',
};

const URGENCY_CLASSES: Record<Urgency, string> = {
    kritis: 'border-rose-200 bg-[#FEE2E2] text-[#B91C1C]',
    tinggi: 'border-amber-200 bg-[#FEF3C7] text-[#92400E]',
    sedang: 'border-amber-200 bg-[#FEF3C7]/70 text-[#92400E]',
    rendah: 'border-emerald-200 bg-[#E8F5EE] text-[#137547]',
};

const STATUS_LABELS: Record<string, string> = {
    open: 'Menunggu Review',
    investigation: 'Dalam Investigasi',
    escalated: 'Dieskalasi',
    resolved: 'Selesai',
    dismissed: 'Ditutup',
};

const STATUS_CLASSES: Record<string, string> = {
    open: 'border-amber-200 bg-[#FEF3C7] text-[#92400E]',
    investigation: 'border-sky-200 bg-[#DBEAFE] text-[#1D4ED8]',
    escalated: 'border-purple-200 bg-purple-50 text-purple-700',
    resolved: 'border-emerald-200 bg-[#DCFCE7] text-[#15803D]',
    dismissed: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
};

function SafetyCard({
    icon: Icon,
    title,
    body,
    action,
    children,
}: {
    icon: typeof Flag;
    title: string;
    body: string;
    action?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8F5EE] text-[#137547]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-[#0F172A]">
                        {title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                        {body}
                    </p>
                    {action && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {action}
                        </div>
                    )}
                    {children && <div className="mt-4">{children}</div>}
                </div>
            </div>
        </section>
    );
}

export default function SafetyIndex({
    activePartner,
    blockedUsers,
    reports,
    flash,
}: SafetyIndexProps) {
    const [blockDialogOpen, setBlockDialogOpen] = useState(false);
    const [blockReason, setBlockReason] = useState('');
    const [busy, setBusy] = useState(false);

    const handleBlockPartner = () => {
        if (!activePartner || busy) {
            return;
        }

        router.post(
            '/blokir',
            {
                blocked_id: activePartner.id,
                reason: blockReason.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => {
                    setBlockDialogOpen(false);
                    setBlockReason('');
                    toast.success(
                        `Akun ${activePartner.name} berhasil diblokir.`,
                    );
                },
                onError: (errors) => {
                    toast.error(
                        Object.values(errors)[0] ?? 'Gagal memblokir pengguna.',
                    );
                },
            },
        );
    };

    const handleUnblock = (item: BlockedUserItem) => {
        if (busy) {
            return;
        }

        router.delete(`/blokir/${item.blockedUserId}`, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onSuccess: () => {
                toast.success(`Blokir terhadap ${item.name} telah dibuka.`);
            },
            onError: () => {
                toast.error('Gagal membuka blokir pengguna.');
            },
        });
    };

    const reportRoomHref = activePartner?.chatRoomId
        ? `/laporan/baru?ruang=${activePartner.chatRoomId}&subjek=${activePartner.id}`
        : activePartner
          ? `/laporan/baru?subjek=${activePartner.id}`
          : '/laporan/baru';

    return (
        <>
            <Head title="Keamanan" />

            <div className="mx-auto w-full max-w-4xl space-y-5 text-[#0F172A]">
                <ZawjanPageHeader
                    backHref="/dashboard"
                    backLabel="Dasbor"
                    title="Keamanan"
                    description="Anda dapat melapor, memblokir, atau mengakhiri ta'aruf kapan saja tanpa izin pihak lain."
                />

                {(flash?.ticket || flash?.success) && (
                    <ZawjanCallout
                        tone="success"
                        title={
                            flash.ticket
                                ? `Tiket #${flash.ticket} diterima`
                                : 'Berhasil'
                        }
                    >
                        {flash.success ??
                            'Laporan Anda telah masuk ke antrean tim moderator.'}
                    </ZawjanCallout>
                )}

                <div className="flex flex-col gap-3.5">
                    {/* 1. Laporkan perilaku (zawjan-1 SafetyCard) */}
                    <SafetyCard
                        icon={Flag}
                        title="Laporkan perilaku"
                        body="Pilih sendiri pesan yang dikirim sebagai bukti. Moderator hanya meninjau bukti yang Anda kirimkan."
                        action={
                            <>
                                <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="rounded-xl border-rose-200 text-[#B91C1C] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                                >
                                    <Link href={reportRoomHref}>
                                        Buat laporan
                                    </Link>
                                </Button>
                                {activePartner &&
                                    activePartner.chatRoomId !== null && (
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                            className="rounded-xl border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC]"
                                        >
                                            <Link
                                                href={`/laporan/baru?subjek=${activePartner.id}`}
                                            >
                                                Laporkan profil saja
                                            </Link>
                                        </Button>
                                    )}
                            </>
                        }
                    >
                        {activePartner && (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569]">
                                <span className="font-semibold text-[#0F172A]">
                                    Pasangan aktif: {activePartner.name}
                                </span>
                                {activePartner.chatRoomId !== null && (
                                    <Badge
                                        variant="outline"
                                        className="border-[#137547]/20 bg-[#E8F5EE] text-[#137547]"
                                    >
                                        CHAT-{activePartner.chatRoomId}
                                    </Badge>
                                )}
                                {activePartner.chatRoomStatus === 'blocked' && (
                                    <Badge
                                        variant="outline"
                                        className="border-rose-200 bg-[#FEE2E2] text-[#B91C1C]"
                                    >
                                        <LockKeyhole className="mr-1 size-3" />
                                        Ruang Dibekukan
                                    </Badge>
                                )}
                            </div>
                        )}
                    </SafetyCard>

                    {/* 2. Blokir pengguna (zawjan-1 SafetyCard + live list & unblock) */}
                    <SafetyCard
                        icon={Ban}
                        title="Blokir pengguna"
                        body="Pengguna yang diblokir tidak muncul di Direktori, tidak dapat menghubungi Anda, dan akses foto privat langsung dicabut."
                        action={
                            activePartner && !activePartner.isBlocked ? (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => setBlockDialogOpen(true)}
                                    className="cursor-pointer rounded-xl bg-[#B91C1C] hover:bg-[#991B1B]"
                                >
                                    <Ban className="size-3.5" />
                                    Blokir {activePartner.name}
                                </Button>
                            ) : undefined
                        }
                    >
                        {blockedUsers.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B]">
                                Anda belum memblokir pengguna mana pun.
                            </p>
                        ) : (
                            <ul className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                                {blockedUsers.map((item) => (
                                    <li
                                        key={item.id}
                                        className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div>
                                            <p className="text-sm font-semibold text-[#0F172A]">
                                                {item.name}
                                            </p>
                                            <p className="text-xs text-[#64748B]">
                                                Diblokir pada{' '}
                                                {item.blockedAt ?? '–'}
                                                {item.reason
                                                    ? ` · Alasan: ${item.reason}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={busy}
                                            onClick={() => handleUnblock(item)}
                                            className="w-fit cursor-pointer rounded-xl border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#E8F5EE] hover:text-[#137547]"
                                        >
                                            <Unlock className="size-3.5" />
                                            Buka blokir
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SafetyCard>

                    {/* 3. Riwayat laporan saya */}
                    <SafetyCard
                        icon={FileText}
                        title="Riwayat laporan saya"
                        body="Pantau status penanganan laporan yang Anda kirimkan ke tim moderator Zawjan."
                    >
                        {reports.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B]">
                                Belum ada laporan yang pernah Anda kirim.
                            </p>
                        ) : (
                            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                                <table className="w-full min-w-[600px] bg-white text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold tracking-wide text-[#475569] uppercase">
                                            <th className="px-3.5 py-2.5">
                                                Tiket
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Terlapor
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Kategori
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Urgensi
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Status
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Bukti
                                            </th>
                                            <th className="px-3.5 py-2.5">
                                                Tanggal
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E2E8F0]">
                                        {reports.map((report) => (
                                            <tr
                                                key={report.id}
                                                className="align-top"
                                            >
                                                <td className="px-3.5 py-3 font-semibold text-[#137547]">
                                                    #{report.ticketCode}
                                                    {report.chatRoomId !==
                                                        null && (
                                                        <span className="mt-0.5 block text-xs font-normal text-[#64748B]">
                                                            CHAT-
                                                            {report.chatRoomId}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3.5 py-3 font-medium text-[#0F172A]">
                                                    {report.reportedName}
                                                </td>
                                                <td className="px-3.5 py-3 text-[#475569]">
                                                    <span>
                                                        {report.category}
                                                    </span>
                                                    {report.category ===
                                                        'Lainnya' &&
                                                        report.otherReason && (
                                                            <span className="mt-0.5 block text-xs text-[#64748B]">
                                                                {
                                                                    report.otherReason
                                                                }
                                                            </span>
                                                        )}
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            URGENCY_CLASSES[
                                                                report.urgency
                                                            ]
                                                        }
                                                    >
                                                        {
                                                            URGENCY_LABELS[
                                                                report.urgency
                                                            ]
                                                        }
                                                    </Badge>
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            STATUS_CLASSES[
                                                                report.status
                                                            ] ??
                                                            'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                                                        }
                                                    >
                                                        {STATUS_LABELS[
                                                            report.status
                                                        ] ?? report.status}
                                                    </Badge>
                                                </td>
                                                <td className="px-3.5 py-3">
                                                    {report.attachmentUrl ? (
                                                        <a
                                                            href={
                                                                report.attachmentUrl
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#137547] hover:underline"
                                                        >
                                                            <Paperclip className="size-3.5" />
                                                            Lihat
                                                        </a>
                                                    ) : (
                                                        <span className="text-xs text-[#64748B]">
                                                            –
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3.5 py-3 text-xs whitespace-nowrap text-[#64748B]">
                                                    {report.createdAt ?? '–'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </SafetyCard>

                    {/* 4. Data akun (matching zawjan-1 SafetyPage) */}
                    <SafetyCard
                        icon={Database}
                        title="Data akun"
                        body="Permintaan unduh atau hapus data akan tersedia setelah kebijakan retensi disetujui. Penghapusan mungkin tidak langsung mencakup bukti laporan yang wajib disimpan."
                        action={
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled
                                className="rounded-xl"
                            >
                                Belum tersedia
                            </Button>
                        }
                    />
                </div>
            </div>

            {/* Block Confirmation Dialog */}
            <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl text-[#093721]">
                            Blokir {activePartner?.name}?
                        </DialogTitle>
                        <DialogDescription>
                            Memblokir pengguna ini akan langsung mencabut semua
                            izin akses foto penuh dan membekukan ruang ta’aruf
                            bersama Anda.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2 py-2">
                        <Label htmlFor="block-reason">
                            Alasan blokir (opsional)
                        </Label>
                        <Textarea
                            id="block-reason"
                            rows={3}
                            maxLength={255}
                            value={blockReason}
                            onChange={(e) => setBlockReason(e.target.value)}
                            placeholder="Contoh: Merasa tidak nyaman dengan komunikasi."
                            className="rounded-xl"
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setBlockDialogOpen(false)}
                            className="rounded-xl"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={busy}
                            onClick={handleBlockPartner}
                            className="cursor-pointer rounded-xl bg-[#B91C1C] hover:bg-[#991B1B]"
                        >
                            {busy ? 'Memproses…' : 'Ya, blokir akun'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
