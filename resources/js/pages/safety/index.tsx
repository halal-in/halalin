import { Head, Link, router } from '@inertiajs/react';
import {
    Ban,
    CheckCircle2,
    Flag,
    LockKeyhole,
    Paperclip,
    Plus,
    ShieldAlert,
    ShieldCheck,
    Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
    kritis: 'border-rose-200 bg-rose-50 text-rose-700',
    tinggi: 'border-amber-200 bg-amber-50 text-amber-800',
    sedang: 'border-yellow-200 bg-yellow-50 text-yellow-800',
    rendah: 'border-emerald-200 bg-[#EAF1EC] text-[#125B44]',
};

const STATUS_LABELS: Record<string, string> = {
    open: 'Menunggu Review',
    investigation: 'Dalam Investigasi',
    escalated: 'Dieskalasi',
    resolved: 'Selesai',
    dismissed: 'Ditutup',
};

const STATUS_CLASSES: Record<string, string> = {
    open: 'border-amber-200 bg-amber-50 text-amber-800',
    investigation: 'border-sky-200 bg-sky-50 text-sky-700',
    escalated: 'border-purple-200 bg-purple-50 text-purple-700',
    resolved: 'border-emerald-200 bg-[#EAF1EC] text-[#125B44]',
    dismissed: 'border-gray-200 bg-gray-100 text-gray-600',
};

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
                    toast.success(`Akun ${activePartner.name} berhasil diblokir.`);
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

    return (
        <>
            <Head title="Keamanan, Pelaporan & Blokir" />

            <div className="mx-auto w-full max-w-6xl space-y-6 text-[#1E322B]">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#125B44] uppercase">
                            <ShieldCheck className="size-4" />
                            Pusat Keamanan &amp; Perlindungan
                        </p>
                        <h1 className="mt-1 font-serif text-2xl font-bold text-[#1E322B] sm:text-3xl">
                            Keamanan, Pelaporan &amp; Blokir
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            Laporkan pelanggaran adab ta&apos;aruf atau blokir pengguna demi kenyamanan dan keamanan ikhtiar Anda.
                        </p>
                    </div>

                    <Button
                        asChild
                        className="rounded-xl bg-[#125B44] text-white hover:bg-[#0e4835]"
                    >
                        <Link href="/laporan/baru">
                            <Plus className="size-4" />
                            Buat Laporan Baru
                        </Link>
                    </Button>
                </div>

                {/* Flash banner */}
                {(flash?.ticket || flash?.success) && (
                    <Alert className="rounded-2xl border-emerald-200 bg-[#EAF1EC] text-[#1E322B]">
                        <CheckCircle2 className="size-4 text-[#125B44]" />
                        <AlertTitle className="font-semibold text-[#125B44]">
                            {flash.ticket
                                ? `Tiket #${flash.ticket} Diterima`
                                : 'Berhasil'}
                        </AlertTitle>
                        <AlertDescription className="text-[#1E322B]/80">
                            {flash.success ??
                                'Laporan Anda telah masuk ke antrean tim moderator.'}
                        </AlertDescription>
                    </Alert>
                )}

                {/* Active Ta'aruf Quick Safety Actions */}
                <Card className="rounded-2xl border-gray-200 bg-white shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg text-[#1E322B]">
                            <ShieldAlert className="size-5 text-[#125B44]" />
                            Tindakan Cepat Ta&apos;aruf Aktif
                        </CardTitle>
                        <CardDescription>
                            Aksi perlindungan langsung untuk sesi ta&apos;aruf yang sedang berlangsung.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {activePartner ? (
                            <div className="flex flex-col gap-4 rounded-xl border border-gray-100 bg-[#F8F9F5] p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-semibold text-[#1E322B]">
                                            {activePartner.name}
                                        </p>
                                        {activePartner.chatRoomId !== null && (
                                            <Badge
                                                variant="outline"
                                                className="border-[#125B44]/20 bg-[#EAF1EC] text-[#125B44]"
                                            >
                                                Ruang CHAT-{activePartner.chatRoomId}
                                            </Badge>
                                        )}
                                        {activePartner.chatRoomStatus === 'blocked' && (
                                            <Badge
                                                variant="outline"
                                                className="border-rose-200 bg-rose-50 text-rose-700"
                                            >
                                                <LockKeyhole className="mr-1 size-3" />
                                                Ruang Dibekukan
                                            </Badge>
                                        )}
                                        {activePartner.isBlocked && (
                                            <Badge
                                                variant="outline"
                                                className="border-rose-200 bg-rose-50 text-rose-700"
                                            >
                                                Diblokir
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-600">
                                        Melaporkan dari ruang obrolan akan membekukan chat dan mengizinkan pemilihan bukti pesan. Melaporkan profil saja tidak membekukan ruang obrolan.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {activePartner.chatRoomId !== null && (
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            className="rounded-xl border-[#125B44]/30 text-[#125B44] hover:bg-[#EAF1EC]"
                                        >
                                            <Link
                                                href={`/laporan/baru?ruang=${activePartner.chatRoomId}&subjek=${activePartner.id}`}
                                            >
                                                <Flag className="size-3.5" />
                                                Laporkan Ruang
                                            </Link>
                                        </Button>
                                    )}

                                    <Button
                                        asChild
                                        variant="outline"
                                        size="sm"
                                        className="rounded-xl border-gray-300 text-[#1E322B] hover:bg-gray-100"
                                    >
                                        <Link
                                            href={`/laporan/baru?subjek=${activePartner.id}`}
                                        >
                                            <Flag className="size-3.5" />
                                            Laporkan Profil
                                        </Link>
                                    </Button>

                                    {!activePartner.isBlocked && (
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            className="rounded-xl"
                                            onClick={() =>
                                                setBlockDialogOpen(true)
                                            }
                                        >
                                            <Ban className="size-3.5" />
                                            Blokir Pengguna
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] p-5 text-sm text-gray-600">
                                Saat ini Anda tidak memiliki sesi ta&apos;aruf aktif. Anda tetap dapat membuat laporan melalui tombol{' '}
                                <Link
                                    href="/laporan/baru"
                                    className="font-semibold text-[#125B44] underline underline-offset-2"
                                >
                                    Buat Laporan Baru
                                </Link>
                                .
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Reports Table */}
                <Card className="rounded-2xl border-gray-200 bg-white shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg text-[#1E322B]">
                            <Flag className="size-5 text-[#125B44]" />
                            Riwayat Laporan Saya
                        </CardTitle>
                        <CardDescription>
                            Pantau status penanganan laporan oleh tim moderator Zawjan.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {reports.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] py-8 text-center text-sm text-gray-500">
                                Belum ada laporan yang pernah Anda kirim.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-gray-200 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                                            <th className="py-3 pr-4">Kode Tiket</th>
                                            <th className="py-3 pr-4">Terlapor</th>
                                            <th className="py-3 pr-4">Kategori</th>
                                            <th className="py-3 pr-4">Urgensi</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 pr-4">Bukti</th>
                                            <th className="py-3">Tanggal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {reports.map((report) => (
                                            <tr key={report.id} className="align-top">
                                                <td className="py-3.5 pr-4 font-semibold text-[#125B44]">
                                                    #{report.ticketCode}
                                                    {report.chatRoomId !== null && (
                                                        <span className="mt-0.5 block text-xs font-normal text-gray-500">
                                                            CHAT-{report.chatRoomId}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 pr-4 font-medium text-[#1E322B]">
                                                    {report.reportedName}
                                                </td>
                                                <td className="py-3.5 pr-4 text-gray-700">
                                                    <span>{report.category}</span>
                                                    {report.category === 'Lainnya' &&
                                                        report.otherReason && (
                                                            <span className="mt-0.5 block text-xs text-gray-500">
                                                                {report.otherReason}
                                                            </span>
                                                        )}
                                                </td>
                                                <td className="py-3.5 pr-4">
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
                                                <td className="py-3.5 pr-4">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            STATUS_CLASSES[
                                                                report.status
                                                            ] ??
                                                            'border-gray-200 bg-gray-100 text-gray-700'
                                                        }
                                                    >
                                                        {STATUS_LABELS[
                                                            report.status
                                                        ] ?? report.status}
                                                    </Badge>
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    {report.attachmentUrl ? (
                                                        <a
                                                            href={
                                                                report.attachmentUrl
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-xs font-medium text-[#125B44] hover:underline"
                                                        >
                                                            <Paperclip className="size-3.5" />
                                                            Lihat
                                                        </a>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">
                                                            –
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 text-xs whitespace-nowrap text-gray-500">
                                                    {report.createdAt ?? '–'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Blocked Users List */}
                <Card className="rounded-2xl border-gray-200 bg-white shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg text-[#1E322B]">
                            <Ban className="size-5 text-rose-600" />
                            Daftar Akun yang Diblokir
                        </CardTitle>
                        <CardDescription>
                            Akun yang diblokir tidak dapat mengirim pesan atau mengakses foto penuh Anda.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {blockedUsers.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] py-8 text-center text-sm text-gray-500">
                                Anda belum memblokir pengguna mana pun.
                            </div>
                        ) : (
                            <ul className="divide-y divide-gray-100">
                                {blockedUsers.map((item) => (
                                    <li
                                        key={item.id}
                                        className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#1E322B]">
                                                {item.name}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                Diblokir pada{' '}
                                                {item.blockedAt ?? '–'}
                                                {item.reason
                                                    ? ` • Alasan: ${item.reason}`
                                                    : ''}
                                            </p>
                                        </div>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={busy}
                                            onClick={() => handleUnblock(item)}
                                            className="w-fit rounded-xl border-gray-300 text-[#1E322B] hover:bg-[#EAF1EC] hover:text-[#125B44]"
                                        >
                                            <Unlock className="size-3.5" />
                                            Buka blokir
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Confirmation Dialog for Blocking Active Partner */}
            <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-[#1E322B]">
                            Blokir {activePartner?.name}?
                        </DialogTitle>
                        <DialogDescription>
                            Memblokir pengguna ini akan langsung mencabut semua izin akses foto penuh dan membekukan ruang ta&apos;aruf bersama Anda.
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
                            className="rounded-xl"
                        >
                            {busy ? 'Memproses...' : 'Ya, Blokir Akun'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
