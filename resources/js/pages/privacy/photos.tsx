import { Head, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    EyeOff,
    ImageOff,
    Share2,
    ShieldCheck,
    Trash2,
    Upload,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
    ZawjanCallout,
    ZawjanConsentSummary,
    ZawjanPageHeader,
    ZawjanPrivacyNotice,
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
import { useAuth } from '@/hooks/use-auth';

interface PrivatePhoto {
    id: number;
    mimeType: string;
    viewUrl: string;
    createdAt: string | null;
}

interface ActivePartner {
    id: number;
    name: string;
    interestId: number;
}

interface OutgoingGrant {
    id: number;
    photoId: number;
    recipientId: number;
    recipientName: string;
    status: 'pending_pendamping' | 'active' | 'revoked' | string;
    confirmedAt: string | null;
    revokedAt: string | null;
    revokedReason: string | null;
    createdAt: string | null;
}

interface ReceivedGrant {
    id: number;
    ownerId: number;
    ownerName: string;
    viewUrl: string;
    confirmedAt: string | null;
}

interface PendampingPendingGrant {
    id: number;
    ownerName: string;
    recipientName: string;
    interestId: number;
    createdAt: string | null;
}

interface PhotoPrivacyPageProps {
    photo: PrivatePhoto | null;
    activePartner: ActivePartner | null;
    outgoingGrants: OutgoingGrant[];
    receivedGrants: ReceivedGrant[];
    pendampingPendingGrants: PendampingPendingGrant[];
    hasVerifiedPendamping: boolean;
    isPendamping: boolean;
    isVerifiedPendamping: boolean;
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '-';
    }

    return new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function grantStatusMeta(status: string): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'active':
            return {
                label: 'Aktif',
                className: 'border-primary/30 bg-secondary text-primary',
            };
        case 'pending_pendamping':
            return {
                label: 'Menunggu konfirmasi pendamping',
                className: 'border-warning-foreground/30 bg-warning text-warning-foreground',
            };
        case 'revoked':
            return {
                label: 'Dicabut',
                className: 'border-danger-foreground/30 bg-danger text-danger-foreground',
            };
        default:
            return {
                label: status,
                className: 'border-border bg-muted text-muted-foreground',
            };
    }
}

function revokeReasonLabel(reason: string | null): string | null {
    if (!reason) {
        return null;
    }

    switch (reason) {
        case 'manual':
            return 'Dicabut manual oleh pemilik';
        case 'photo_replaced':
            return 'Foto diganti atau dihapus';
        case 'blocked':
            return 'Pemblokiran pengguna';
        default:
            return reason;
    }
}

export default function PrivacyPhotosPage({
    photo,
    activePartner,
    outgoingGrants,
    receivedGrants,
    pendampingPendingGrants,
    hasVerifiedPendamping,
    isPendamping,
    isVerifiedPendamping,
}: PhotoPrivacyPageProps) {
    const { user } = useAuth();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [busyActionId, setBusyActionId] = useState<string | null>(null);
    const [shareDialogOpen, setShareDialogOpen] = useState(false);
    const [revokeTarget, setRevokeTarget] = useState<OutgoingGrant | null>(
        null,
    );

    const uploadForm = useForm<{ photo: File | null }>({
        photo: null,
    });

    const handleUploadSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (!uploadForm.data.photo) {
            toast.error('Silakan pilih file foto terlebih dahulu.');
            return;
        }

        uploadForm.post('/privasi/foto', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset();
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
                toast.success('Foto privat berhasil disimpan.');
            },
            onError: (errors) => {
                const msg =
                    errors.photo ||
                    'Gagal mengunggah foto. Periksa format & ukuran.';
                toast.error(msg);
            },
        });
    };

    const handleDeletePhoto = () => {
        if (!photo) {
            return;
        }

        setBusyActionId(`delete-${photo.id}`);
        router.delete(`/privasi/foto/${photo.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Foto privat telah dihapus.');
            },
            onError: () => {
                toast.error('Gagal menghapus foto privat.');
            },
            onFinish: () => setBusyActionId(null),
        });
    };

    const handleRequestGrant = () => {
        if (!photo || !activePartner) {
            return;
        }

        setBusyActionId('grant-request');
        router.post(
            '/privasi/izin',
            {
                photo_id: photo.id,
                interest_id: activePartner.interestId,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShareDialogOpen(false);
                    toast.success(
                        'Permintaan dikirim ke pendamping Anda untuk dikonfirmasi.',
                    );
                },
                onError: (errors) => {
                    const firstError =
                        Object.values(errors)[0] ||
                        'Tidak dapat mengajukan izin akses foto.';
                    toast.error(firstError);
                },
                onFinish: () => setBusyActionId(null),
            },
        );
    };

    const handleRevokeGrant = (grantId: number) => {
        setBusyActionId(`revoke-${grantId}`);
        router.post(
            `/privasi/izin/${grantId}/cabut`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRevokeTarget(null);
                    toast.success('Akses foto dicabut.');
                },
                onError: () => {
                    toast.error('Gagal mencabut izin akses foto.');
                },
                onFinish: () => setBusyActionId(null),
            },
        );
    };

    const handleConfirmGrant = (grantId: number) => {
        setBusyActionId(`confirm-${grantId}`);
        router.post(
            `/privasi/izin/${grantId}/konfirmasi`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Izin akses foto berhasil dikonfirmasi.');
                },
                onError: (errors) => {
                    const firstError =
                        Object.values(errors)[0] ||
                        'Tidak dapat mengonfirmasi izin akses foto.';
                    toast.error(firstError);
                },
                onFinish: () => setBusyActionId(null),
            },
        );
    };

    const hasExistingPartnerGrant =
        Boolean(photo && activePartner) &&
        outgoingGrants.some(
            (grant) =>
                grant.photoId === photo?.id &&
                grant.recipientId === activePartner?.id &&
                (grant.status === 'pending_pendamping' ||
                    grant.status === 'active'),
        );

    const canRequestShare =
        Boolean(photo && activePartner && hasVerifiedPendamping) &&
        !hasExistingPartnerGrant;

    return (
        <>
            <Head title="Privasi & Foto" />

            <div className="mx-auto max-w-5xl space-y-6 text-foreground">
                <ZawjanPageHeader
                    backHref={user?.homeUrl ?? '/'}
                    backLabel="Kembali"
                    title="Privasi & Foto"
                    description="Foto Anda tersembunyi sampai Anda memberi izin kepada pasangan ta’aruf aktif dan pendamping Anda mengonfirmasinya."
                />

                {/* Pendamping Confirmation Section (No Photo Preview) */}
                {(isPendamping || pendampingPendingGrants.length > 0) && (
                    <section className="rounded-2xl border border-primary/20 bg-card p-5 shadow-xs sm:p-6">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-heading">
                                    <ShieldCheck className="h-5 w-5 text-primary" />
                                    Konfirmasi Pendamping (Tanpa Pratinjau Foto)
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Pendamping Anda mengonfirmasi izin, bukan
                                    menerima atau melihat foto peserta.
                                </p>
                            </div>
                            <Badge className="border border-primary/20 bg-secondary text-primary">
                                {pendampingPendingGrants.length} Menunggu
                            </Badge>
                        </div>

                        {!isVerifiedPendamping && (
                            <ZawjanCallout tone="warning" className="mb-4">
                                Akun pendamping Anda belum terverifikasi.
                                Selesaikan verifikasi identitas terlebih dahulu
                                sebelum mengonfirmasi izin akses foto.
                            </ZawjanCallout>
                        )}

                        {pendampingPendingGrants.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-input bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                                Tidak ada permintaan izin foto yang menunggu
                                konfirmasi Anda saat ini.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {pendampingPendingGrants.map((grant) => (
                                    <div
                                        key={grant.id}
                                        className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-muted p-4 sm:flex-row sm:items-center"
                                    >
                                        <div className="space-y-1">
                                            <p className="text-sm font-semibold text-foreground">
                                                {grant.ownerName} →{' '}
                                                {grant.recipientName}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Sesi ta’aruf #{grant.interestId}{' '}
                                                · {formatDate(grant.createdAt)}
                                            </p>
                                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                                                <EyeOff className="h-3.5 w-3.5" />
                                                Pratinjau foto disembunyikan
                                                dari pendamping
                                            </p>
                                        </div>

                                        <Button
                                            type="button"
                                            disabled={
                                                !isVerifiedPendamping ||
                                                busyActionId ===
                                                    `confirm-${grant.id}`
                                            }
                                            onClick={() =>
                                                handleConfirmGrant(grant.id)
                                            }
                                            className="cursor-pointer rounded-xl bg-[#137547] text-white hover:bg-[#0F5E39]"
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                            {busyActionId ===
                                            `confirm-${grant.id}`
                                                ? 'Mengonfirmasi…'
                                                : 'Konfirmasi izin'}
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* zawjan-1 2-column grid: 260px left preview card + right grant controls */}
                <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)] md:items-start">
                    {/* Left column: Private Owner Preview & Upload */}
                    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-foreground">
                                Pratinjau (hanya Anda)
                            </p>
                            {photo && (
                                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">
                                    Privat
                                </span>
                            )}
                        </div>

                        {photo ? (
                            <div className="space-y-2.5">
                                <img
                                    src={photo.viewUrl}
                                    alt="Pratinjau foto profil Anda"
                                    className="aspect-[4/5] w-full rounded-xl border border-border bg-muted object-cover"
                                />
                                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                    <span className="truncate">
                                        {formatDate(photo.createdAt)}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={
                                            busyActionId ===
                                            `delete-${photo.id}`
                                        }
                                        onClick={handleDeletePhoto}
                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold text-danger-foreground transition hover:bg-danger disabled:opacity-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        {busyActionId === `delete-${photo.id}`
                                            ? 'Menghapus…'
                                            : 'Hapus'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex aspect-[4/5] flex-col items-center justify-center rounded-xl border border-dashed border-input bg-muted px-4 text-center">
                                <ImageOff className="mb-2 h-8 w-8 text-muted-foreground" />
                                <p className="text-sm font-medium text-foreground">
                                    Belum ada foto yang diunggah.
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    JPG, PNG, atau WEBP maks. 5 MB.
                                </p>
                            </div>
                        )}

                        <form
                            onSubmit={handleUploadSubmit}
                            className="space-y-2.5 border-t border-border pt-3"
                        >
                            <label
                                htmlFor="private-photo-input"
                                className="block text-xs font-semibold text-foreground"
                            >
                                {photo
                                    ? 'Ganti foto profil privat'
                                    : 'Unggah foto profil privat'}
                            </label>
                            <input
                                ref={fileInputRef}
                                id="private-photo-input"
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                    uploadForm.setData(
                                        'photo',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                className="block w-full cursor-pointer rounded-xl border border-input bg-muted px-2.5 py-2 text-xs text-foreground file:mr-2.5 file:rounded-lg file:border-0 file:bg-secondary file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-primary"
                            />
                            {uploadForm.errors.photo && (
                                <p className="text-xs font-medium text-danger-foreground">
                                    {uploadForm.errors.photo}
                                </p>
                            )}
                            {photo && (
                                <p className="text-[11px] leading-snug text-muted-foreground">
                                    Mengganti foto otomatis mencabut seluruh
                                    izin akses sebelumnya.
                                </p>
                            )}
                            <Button
                                type="submit"
                                disabled={
                                    uploadForm.processing ||
                                    !uploadForm.data.photo
                                }
                                className="w-full cursor-pointer rounded-xl bg-[#137547] text-white hover:bg-[#0F5E39]"
                            >
                                <Upload className="h-4 w-4" />
                                {uploadForm.processing
                                    ? 'Mengunggah…'
                                    : photo
                                      ? 'Simpan foto pengganti'
                                      : 'Unggah foto'}
                            </Button>
                        </form>
                    </section>

                    {/* Right column: Grants & Notice */}
                    <div className="min-w-0 space-y-5">
                        <section
                            aria-labelledby="grants-title"
                            className="space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2
                                    id="grants-title"
                                    className="font-serif text-xl font-semibold text-heading"
                                >
                                    Akses foto
                                </h2>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={!canRequestShare}
                                    onClick={() => setShareDialogOpen(true)}
                                    className="cursor-pointer rounded-xl bg-[#137547] text-white hover:bg-[#0F5E39]"
                                >
                                    <Share2 className="h-4 w-4" />
                                    Bagikan foto
                                </Button>
                            </div>

                            {!activePartner && (
                                <ZawjanCallout tone="info">
                                    Tidak ada pasangan ta’aruf aktif yang dapat
                                    diberi akses baru.
                                </ZawjanCallout>
                            )}

                            {activePartner && !hasVerifiedPendamping && (
                                <ZawjanCallout tone="warning">
                                    Pendamping terverifikasi wajib aktif sebelum
                                    Anda dapat memberikan izin akses foto ke{' '}
                                    <strong className="font-semibold">
                                        {activePartner.name}
                                    </strong>
                                    .
                                </ZawjanCallout>
                            )}

                            {activePartner &&
                                hasVerifiedPendamping &&
                                hasExistingPartnerGrant && (
                                    <ZawjanCallout tone="success">
                                        Izin akses foto untuk pasangan aktif{' '}
                                        <strong className="font-semibold">
                                            {activePartner.name}
                                        </strong>{' '}
                                        sudah diajukan atau aktif.
                                    </ZawjanCallout>
                                )}

                            {outgoingGrants.length === 0 ? (
                                <p className="rounded-2xl border border-dashed border-input bg-card p-5 text-sm text-muted-foreground">
                                    Belum ada yang dapat melihat foto Anda.
                                </p>
                            ) : (
                                <ul className="flex flex-col gap-2.5">
                                    {outgoingGrants.map((grant) => {
                                        const meta = grantStatusMeta(
                                            grant.status,
                                        );
                                        const reasonText = revokeReasonLabel(
                                            grant.revokedReason,
                                        );
                                        const canRevoke =
                                            grant.status ===
                                                'pending_pendamping' ||
                                            grant.status === 'active';

                                        return (
                                            <li
                                                key={grant.id}
                                                className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs"
                                            >
                                                <div className="w-full sm:w-auto sm:min-w-36 sm:flex-1">
                                                    <p className="font-semibold text-foreground">
                                                        {grant.recipientName}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground sm:text-sm">
                                                        Peserta ·{' '}
                                                        {formatDate(
                                                            grant.confirmedAt ??
                                                                grant.createdAt,
                                                        )}
                                                    </p>
                                                    {reasonText && (
                                                        <p className="mt-0.5 text-xs font-medium text-danger-foreground">
                                                            Alasan:{' '}
                                                            {reasonText}
                                                        </p>
                                                    )}
                                                </div>

                                                <span
                                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                                                >
                                                    {meta.label}
                                                </span>

                                                {canRevoke && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={
                                                            busyActionId ===
                                                            `revoke-${grant.id}`
                                                        }
                                                        onClick={() =>
                                                            setRevokeTarget(
                                                                grant,
                                                            )
                                                        }
                                                        className="cursor-pointer rounded-xl border-danger-foreground/30 text-danger-foreground hover:bg-danger hover:text-danger-foreground"
                                                    >
                                                        Cabut akses foto
                                                    </Button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>

                        {/* Received Active Photos */}
                        {receivedGrants.length > 0 && (
                            <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h2 className="font-serif text-lg font-semibold text-heading">
                                            Foto Pasangan yang Dibagikan
                                        </h2>
                                        <p className="text-xs text-muted-foreground sm:text-sm">
                                            Ditampilkan melalui tautan privat
                                            setelah izin aktif dan dikonfirmasi
                                            pendamping.
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                                        {receivedGrants.length} Aktif
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    {receivedGrants.map((grant) => (
                                        <div
                                            key={grant.id}
                                            className="overflow-hidden rounded-xl border border-border bg-muted"
                                        >
                                            <img
                                                src={grant.viewUrl}
                                                alt={`Foto privat dari ${grant.ownerName}`}
                                                className="h-56 w-full bg-card object-contain"
                                            />
                                            <div className="border-t border-border p-3">
                                                <p className="text-sm font-semibold text-foreground">
                                                    {grant.ownerName}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Izin aktif sejak{' '}
                                                    {formatDate(
                                                        grant.confirmedAt,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        <ZawjanPrivacyNotice title="Akses aktif setelah pendamping Anda mengonfirmasi.">
                            Dapat dicabut kapan saja. Salinan yang pernah dilihat
                            atau ditangkap layar tidak dapat ditarik kembali.
                        </ZawjanPrivacyNotice>
                    </div>
                </div>
            </div>

            {/* Share Consent Summary Dialog (zawjan-1 PrivacyPage pattern) */}
            <Dialog
                open={shareDialogOpen}
                onOpenChange={(open) =>
                    busyActionId !== 'grant-request' && setShareDialogOpen(open)
                }
            >
                <DialogContent className="rounded-2xl sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl text-heading">
                            Bagikan foto kepada…
                        </DialogTitle>
                        <DialogDescription>
                            Anda hanya dapat memberi izin kepada pasangan ta’aruf
                            aktif. Pendamping Anda mengonfirmasi izin, bukan
                            menerima foto.
                        </DialogDescription>
                    </DialogHeader>

                    <ZawjanConsentSummary
                        items={[
                            {
                                label: 'Siapa yang melihat',
                                value: activePartner?.name ?? '—',
                            },
                            {
                                label: 'Yang dibagikan',
                                value: 'Satu foto profil, ditampilkan melalui tautan terlindungi.',
                            },
                            {
                                label: 'Durasi',
                                value: 'Akses berakhir jika Anda mencabut izin, mengganti atau menghapus foto, memblokir penerima, atau mengakhiri ta’aruf.',
                            },
                            {
                                label: 'Pencabutan',
                                value: 'Dapat dicabut kapan saja. Salinan yang pernah dilihat atau ditangkap layar tidak dapat ditarik kembali.',
                            },
                        ]}
                    />

                    <p className="text-xs text-muted-foreground sm:text-sm">
                        Akses aktif setelah pendamping Anda mengonfirmasi.
                    </p>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busyActionId === 'grant-request'}
                            onClick={() => setShareDialogOpen(false)}
                            className="rounded-xl"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            disabled={
                                !canRequestShare ||
                                busyActionId === 'grant-request'
                            }
                            onClick={handleRequestGrant}
                            className="cursor-pointer rounded-xl bg-[#137547] text-white hover:bg-[#0F5E39]"
                        >
                            {busyActionId === 'grant-request'
                                ? 'Mengirim…'
                                : 'Minta konfirmasi pendamping'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Revoke Confirmation Dialog (zawjan-1 PrivacyPage pattern) */}
            <Dialog
                open={revokeTarget !== null}
                onOpenChange={(open) => !open && setRevokeTarget(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl text-heading">
                            Cabut akses foto?
                        </DialogTitle>
                        <DialogDescription>
                            {revokeTarget?.recipientName}
                        </DialogDescription>
                    </DialogHeader>

                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Foto tidak akan dapat dibuka lagi melalui Zawjan, tetapi
                        salinan yang pernah dilihat tidak dapat ditarik kembali.
                        Percakapan tetap berjalan.
                    </p>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={
                                revokeTarget !== null &&
                                busyActionId === `revoke-${revokeTarget.id}`
                            }
                            onClick={() => setRevokeTarget(null)}
                            className="rounded-xl"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={
                                revokeTarget !== null &&
                                busyActionId === `revoke-${revokeTarget.id}`
                            }
                            onClick={() =>
                                revokeTarget &&
                                handleRevokeGrant(revokeTarget.id)
                            }
                            className="cursor-pointer rounded-xl bg-[#B91C1C] hover:bg-[#991B1B]"
                        >
                            {revokeTarget !== null &&
                            busyActionId === `revoke-${revokeTarget.id}`
                                ? 'Mencabut…'
                                : 'Cabut akses foto'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
