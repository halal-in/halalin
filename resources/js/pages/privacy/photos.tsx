import { Head, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    EyeOff,
    ImageIcon,
    Lock,
    ShieldCheck,
    Trash2,
    Upload,
    UserCheck,
    XCircle,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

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
                className: 'border-emerald-200 bg-[#EAF1EC] text-[#125B44]',
            };
        case 'pending_pendamping':
            return {
                label: 'Menunggu Pendamping',
                className: 'border-amber-200 bg-amber-50 text-amber-800',
            };
        case 'revoked':
            return {
                label: 'Dicabut',
                className: 'border-rose-200 bg-rose-50 text-rose-700',
            };
        default:
            return {
                label: status,
                className: 'border-gray-200 bg-gray-100 text-gray-700',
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
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [busyActionId, setBusyActionId] = useState<string | null>(null);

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
                    errors.photo || 'Gagal mengunggah foto. Periksa format & ukuran.';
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
                    toast.success(
                        'Permintaan izin dikirim untuk dikonfirmasi pendamping.',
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
                    toast.success('Izin akses foto telah dicabut.');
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

    return (
        <>
            <Head title="Privasi Foto Penuh" />

            <div className="mx-auto max-w-5xl space-y-8 text-[#1E322B]">
                {/* Header */}
                <div className="rounded-2xl border border-[#125B44]/15 bg-white p-6 shadow-xs sm:p-8">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-2 rounded-full bg-[#EAF1EC] px-3 py-1 text-xs font-semibold text-[#125B44]">
                                <Lock className="h-3.5 w-3.5" />
                                Privasi Foto Penuh
                            </div>
                            <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1E322B] sm:text-3xl">
                                Pengelolaan Foto Privat &amp; Izin Ta&apos;aruf
                            </h1>
                            <p className="max-w-2xl text-sm leading-relaxed text-gray-600">
                                Foto penuh Anda disimpan secara privat di server
                                tanpa URL publik. Akses hanya dapat dibuka oleh
                                pasangan ta&apos;aruf aktif setelah Anda memberi
                                izin dan dikonfirmasi oleh pendamping
                                terverifikasi.
                            </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#125B44]/20 bg-[#F8F9F5] px-4 py-3 text-xs font-medium text-[#125B44]">
                            <EyeOff className="h-4 w-4 shrink-0" />
                            <span>
                                Pendamping mengonfirmasi tanpa melihat foto
                            </span>
                        </div>
                    </div>
                </div>

                {/* Pendamping Confirmation Section */}
                {(isPendamping || pendampingPendingGrants.length > 0) && (
                    <section className="rounded-2xl border border-[#125B44]/20 bg-white p-6 shadow-xs">
                        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <div className="flex items-center gap-2">
                                    <ShieldCheck className="h-5 w-5 text-[#125B44]" />
                                    <h2 className="text-lg font-bold text-[#1E322B]">
                                        Konfirmasi Pendamping (Tanpa Pratinjau
                                        Foto)
                                    </h2>
                                </div>
                                <p className="mt-1 text-sm text-gray-600">
                                    Anda memverifikasi persetujuan pembukaan foto
                                    untuk peserta yang Anda dampingi. Demi adab
                                    dan privasi, foto tidak ditampilkan kepada
                                    pendamping.
                                </p>
                            </div>
                            <Badge className="border border-[#125B44]/20 bg-[#EAF1EC] text-[#125B44]">
                                {pendampingPendingGrants.length} Menunggu
                            </Badge>
                        </div>

                        {!isVerifiedPendamping && (
                            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                Akun pendamping Anda belum terverifikasi.
                                Selesaikan verifikasi terlebih dahulu sebelum
                                mengonfirmasi izin akses foto.
                            </div>
                        )}

                        {pendampingPendingGrants.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] px-4 py-6 text-center text-sm text-gray-500">
                                Tidak ada permintaan izin foto yang menunggu
                                konfirmasi Anda saat ini.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {pendampingPendingGrants.map((grant) => (
                                    <div
                                        key={grant.id}
                                        className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 bg-[#F8F9F5] p-4 sm:flex-row sm:items-center"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1E322B]">
                                                <span>{grant.ownerName}</span>
                                                <span className="text-gray-400">
                                                    &rarr;
                                                </span>
                                                <span>
                                                    {grant.recipientName}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-600">
                                                Pemilik foto meminta izin untuk
                                                membuka foto privat kepada
                                                pasangan ta&apos;arufnya (Sesi #
                                                {grant.interestId}) •{' '}
                                                {formatDate(grant.createdAt)}
                                            </p>
                                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#125B44]">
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
                                            className="cursor-pointer bg-[#125B44] text-white hover:bg-[#0e4735]"
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                            {busyActionId ===
                                            `confirm-${grant.id}`
                                                ? 'Mengonfirmasi...'
                                                : 'Konfirmasi izin'}
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Participant Section */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Upload / Manage Private Photo */}
                    <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ImageIcon className="h-5 w-5 text-[#125B44]" />
                                <h2 className="text-lg font-bold text-[#1E322B]">
                                    Foto Privat Saya
                                </h2>
                            </div>
                            {photo ? (
                                <Badge className="border border-emerald-200 bg-[#EAF1EC] text-[#125B44]">
                                    Tersimpan Privat
                                </Badge>
                            ) : (
                                <Badge variant="secondary">Belum Ada Foto</Badge>
                            )}
                        </div>

                        {photo ? (
                            <div className="space-y-3">
                                <div className="overflow-hidden rounded-xl border border-gray-200 bg-[#F8F9F5]">
                                    <img
                                        src={photo.viewUrl}
                                        alt="Foto privat Anda"
                                        className="h-64 w-full object-contain"
                                    />
                                </div>
                                <div className="flex items-center justify-between text-xs text-gray-500">
                                    <span>
                                        Diunggah {formatDate(photo.createdAt)}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        disabled={
                                            busyActionId ===
                                            `delete-${photo.id}`
                                        }
                                        onClick={handleDeletePhoto}
                                        className="cursor-pointer"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        {busyActionId === `delete-${photo.id}`
                                            ? 'Menghapus...'
                                            : 'Hapus Foto'}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-[#F8F9F5] px-4 text-center">
                                <Lock className="mb-2 h-8 w-8 text-[#125B44]/60" />
                                <p className="text-sm font-medium text-[#1E322B]">
                                    Anda belum mengunggah foto privat
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    Format JPG, PNG, atau WebP (maksimal 5 MB).
                                </p>
                            </div>
                        )}

                        <form
                            onSubmit={handleUploadSubmit}
                            className="space-y-3 border-t border-gray-100 pt-4"
                        >
                            <label
                                htmlFor="private-photo-input"
                                className="block text-sm font-medium text-[#1E322B]"
                            >
                                {photo
                                    ? 'Ganti Foto Privat'
                                    : 'Unggah Foto Privat'}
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
                                className="block w-full cursor-pointer rounded-lg border border-gray-200 bg-[#F8F9F5] px-3 py-2 text-sm text-gray-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#EAF1EC] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#125B44]"
                            />
                            {uploadForm.errors.photo && (
                                <p className="text-xs font-medium text-rose-600">
                                    {uploadForm.errors.photo}
                                </p>
                            )}
                            {photo && (
                                <p className="text-xs text-gray-500">
                                    Mengganti foto akan otomatis mencabut seluruh
                                    izin akses foto sebelumnya.
                                </p>
                            )}
                            <Button
                                type="submit"
                                disabled={
                                    uploadForm.processing ||
                                    !uploadForm.data.photo
                                }
                                className="w-full cursor-pointer bg-[#125B44] text-white hover:bg-[#0e4735]"
                            >
                                <Upload className="h-4 w-4" />
                                {uploadForm.processing
                                    ? 'Mengunggah...'
                                    : photo
                                      ? 'Simpan Foto Pengganti'
                                      : 'Unggah Foto Privat'}
                            </Button>
                        </form>
                    </section>

                    {/* Grant Access & Outgoing Grants */}
                    <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs lg:col-span-6">
                        <div className="flex items-center gap-2">
                            <UserCheck className="h-5 w-5 text-[#125B44]" />
                            <h2 className="text-lg font-bold text-[#1E322B]">
                                Izin Akses untuk Pasangan Ta&apos;aruf
                            </h2>
                        </div>

                        <div className="rounded-xl border border-[#125B44]/15 bg-[#F8F9F5] p-4 space-y-3">
                            {activePartner ? (
                                <>
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-medium text-gray-500">
                                                Pasangan Ta&apos;aruf Aktif
                                            </p>
                                            <p className="text-base font-bold text-[#1E322B]">
                                                {activePartner.name}
                                            </p>
                                        </div>
                                        <Badge className="border border-emerald-200 bg-[#EAF1EC] text-[#125B44]">
                                            Sesi #{activePartner.interestId}
                                        </Badge>
                                    </div>

                                    <p className="text-xs leading-relaxed text-gray-600">
                                        Setelah Anda mengajukan izin, permintaan
                                        akan berstatus{' '}
                                        <strong>Menunggu Pendamping</strong>.
                                        Pendamping mengonfirmasi tanpa melihat
                                        foto sebelum pasangan Anda dapat
                                        membukanya.
                                    </p>

                                    {!hasVerifiedPendamping && (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                                            Anda belum memiliki pendamping
                                            terverifikasi. Pendamping
                                            terverifikasi wajib ada sebelum
                                            memberikan izin akses foto.
                                        </div>
                                    )}

                                    <Button
                                        type="button"
                                        disabled={
                                            !photo ||
                                            !hasVerifiedPendamping ||
                                            hasExistingPartnerGrant ||
                                            busyActionId === 'grant-request'
                                        }
                                        onClick={handleRequestGrant}
                                        className="w-full cursor-pointer bg-[#125B44] text-white hover:bg-[#0e4735]"
                                    >
                                        <ShieldCheck className="h-4 w-4" />
                                        {busyActionId === 'grant-request'
                                            ? 'Mengirim Permintaan...'
                                            : hasExistingPartnerGrant
                                              ? 'Izin Sudah Diajukan / Aktif'
                                              : 'Berikan Izin Akses Foto'}
                                    </Button>
                                </>
                            ) : (
                                <p className="text-sm text-gray-600">
                                    Saat ini Anda belum memiliki pasangan
                                    ta&apos;aruf aktif yang dapat diberikan izin
                                    pembukaan foto.
                                </p>
                            )}
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#1E322B]">
                                Daftar Izin yang Anda Berikan
                            </h3>

                            {outgoingGrants.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] px-4 py-6 text-center text-xs text-gray-500">
                                    Belum ada riwayat izin pembukaan foto.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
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
                                            <div
                                                key={grant.id}
                                                className="flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3.5 sm:flex-row sm:items-center"
                                            >
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-sm font-semibold text-[#1E322B]">
                                                            {
                                                                grant.recipientName
                                                            }
                                                        </span>
                                                        <Badge
                                                            className={
                                                                meta.className
                                                            }
                                                        >
                                                            {meta.label}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-xs text-gray-500">
                                                        Dibuat{' '}
                                                        {formatDate(
                                                            grant.createdAt,
                                                        )}
                                                        {grant.confirmedAt
                                                            ? ` • Dikonfirmasi ${formatDate(grant.confirmedAt)}`
                                                            : ''}
                                                    </p>
                                                    {reasonText && (
                                                        <p className="text-xs text-rose-600">
                                                            Alasan: {reasonText}
                                                        </p>
                                                    )}
                                                </div>

                                                {canRevoke && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={
                                                            busyActionId ===
                                                            `revoke-${grant.id}`
                                                        }
                                                        onClick={() =>
                                                            handleRevokeGrant(
                                                                grant.id,
                                                            )
                                                        }
                                                        className="cursor-pointer border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                                    >
                                                        <XCircle className="h-3.5 w-3.5" />
                                                        {busyActionId ===
                                                        `revoke-${grant.id}`
                                                            ? 'Mencabut...'
                                                            : 'Cabut akses'}
                                                    </Button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Received Active Photos from Partner */}
                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold text-[#1E322B]">
                                Foto Pasangan yang Dibagikan kepada Anda
                            </h2>
                            <p className="text-sm text-gray-600">
                                Hanya foto dengan izin aktif dan terkonfirmasi
                                pendamping yang dapat ditampilkan di sini.
                            </p>
                        </div>
                        <Badge className="border border-emerald-200 bg-[#EAF1EC] text-[#125B44]">
                            {receivedGrants.length} Aktif
                        </Badge>
                    </div>

                    {receivedGrants.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-200 bg-[#F8F9F5] px-4 py-8 text-center text-sm text-gray-500">
                            Belum ada foto pasangan ta&apos;aruf yang sedang
                            dibagikan kepada Anda.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {receivedGrants.map((grant) => (
                                <div
                                    key={grant.id}
                                    className="overflow-hidden rounded-xl border border-gray-200 bg-[#F8F9F5]"
                                >
                                    <img
                                        src={grant.viewUrl}
                                        alt={`Foto privat dari ${grant.ownerName}`}
                                        className="h-56 w-full object-contain bg-white"
                                    />
                                    <div className="border-t border-gray-200 p-3">
                                        <p className="text-sm font-semibold text-[#1E322B]">
                                            {grant.ownerName}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            Izin aktif sejak{' '}
                                            {formatDate(grant.confirmedAt)}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}
