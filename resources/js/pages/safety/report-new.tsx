import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    FileImage,
    Lock,
    MessagesSquare,
    Send,
    ShieldAlert,
    X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { decryptMessage, type EncryptedEnvelope } from '@/lib/e2ee';
import type { Auth } from '@/types/auth';

interface EligibleSubject {
    id: number;
    name: string;
    roleLabel: string;
}

interface RoomInfo {
    id: number;
    status: string;
    label: string;
}

interface RoomMessageItem {
    id: number;
    sender_id: number;
    sender_name: string;
    created_at: string | null;
    time_label: string;
    content: string;
    is_encrypted: boolean;
    iv: string | null;
    key_version: number;
    ciphertext_sha256: string | null;
}

interface DecryptedMessageState {
    plaintext: string;
    ok: boolean;
}

interface ReportNewProps {
    categories: string[];
    eligibleSubjects: EligibleSubject[];
    selectedSubjectId: number | null;
    room: RoomInfo | null;
    roomMessages: RoomMessageItem[];
}

export default function SafetyReportNew({
    categories,
    eligibleSubjects,
    selectedSubjectId,
    room,
    roomMessages,
}: ReportNewProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const currentUserId = auth.user.id;

    const [reportedId, setReportedId] = useState<string>(
        selectedSubjectId ? String(selectedSubjectId) : '',
    );
    const [category, setCategory] = useState<string>(categories[0] ?? '');
    const [otherReason, setOtherReason] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [selectedMessageIds, setSelectedMessageIds] = useState<number[]>([]);
    const [decryptedMap, setDecryptedMap] = useState<
        Record<number, DecryptedMessageState>
    >({});
    const [decrypting, setDecrypting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (!room || roomMessages.length === 0) {
            return;
        }

        let cancelled = false;
        setDecrypting(true);

        const runDecrypt = async () => {
            const nextMap: Record<number, DecryptedMessageState> = {};

            for (const msg of roomMessages) {
                if (!msg.is_encrypted) {
                    nextMap[msg.id] = { plaintext: msg.content, ok: true };
                    continue;
                }

                const envelope: EncryptedEnvelope = {
                    isEncrypted: msg.is_encrypted,
                    iv: msg.iv,
                    keyVersion: msg.key_version,
                    ciphertextSha256: msg.ciphertext_sha256,
                    content: msg.content,
                };

                try {
                    const result = await decryptMessage(
                        room.id,
                        currentUserId,
                        envelope,
                    );
                    nextMap[msg.id] = {
                        plaintext: result.ok
                            ? result.plaintext
                            : '[Pesan terenkripsi tidak dapat didekripsi di perangkat ini]',
                        ok: result.ok,
                    };
                } catch {
                    nextMap[msg.id] = {
                        plaintext:
                            '[Pesan terenkripsi tidak dapat didekripsi di perangkat ini]',
                        ok: false,
                    };
                }
            }

            if (!cancelled) {
                setDecryptedMap(nextMap);
                setDecrypting(false);
            }
        };

        void runDecrypt();

        return () => {
            cancelled = true;
        };
    }, [room, roomMessages, currentUserId]);

    const toggleMessage = (messageId: number, checked: boolean) => {
        setSelectedMessageIds((prev) => {
            if (checked) {
                return prev.includes(messageId) ? prev : [...prev, messageId];
            }

            return prev.filter((id) => id !== messageId);
        });
    };

    const handleOtherReasonChange = (e: ChangeEvent<HTMLInputElement>) => {
        const sanitized = e.target.value.replace(/[\r\n]+/g, ' ').slice(0, 100);
        setOtherReason(sanitized);
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        setAttachment(file);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (submitting) {
            return;
        }

        const evidenceMessages = room
            ? selectedMessageIds
                  .map((id) => {
                      const entry = decryptedMap[id];
                      const fallback =
                          roomMessages.find((m) => m.id === id)?.content ?? '';
                      const plaintext = entry?.ok ? entry.plaintext : fallback;

                      return {
                          message_id: id,
                          plaintext: plaintext.trim(),
                      };
                  })
                  .filter((item) => item.plaintext !== '')
            : [];

        const payload: Record<string, unknown> = {
            reported_id: reportedId ? Number(reportedId) : '',
            category,
            other_reason: category === 'Lainnya' ? otherReason : null,
            description: description.trim() || null,
            chat_room_id: room ? room.id : null,
        };

        if (evidenceMessages.length > 0) {
            payload.evidence_messages = evidenceMessages;
        }

        if (attachment) {
            payload.attachment = attachment;
        }

        router.post('/laporan', payload as never, {
            forceFormData: attachment !== null,
            preserveScroll: true,
            onStart: () => {
                setSubmitting(true);
                setErrors({});
            },
            onFinish: () => setSubmitting(false),
            onError: (errs) => {
                setErrors(errs);
                const firstError = Object.values(errs)[0];
                if (firstError) {
                    toast.error(firstError);
                }
            },
        });
    };

    return (
        <>
            <Head title="Buat Laporan Pelanggaran" />

            <div className="mx-auto w-full max-w-3xl space-y-6 text-[#1E322B]">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <Link
                            href="/keamanan"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#125B44] hover:underline"
                        >
                            <ArrowLeft className="size-4" />
                            Kembali ke Keamanan &amp; Laporan
                        </Link>
                        <h1 className="mt-2 font-serif text-2xl font-bold text-[#1E322B] sm:text-3xl">
                            Buat Laporan Pelanggaran
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            Setiap laporan ditinjau secara rahasia oleh tim moderator Zawjan sesuai adab dan SOP syar&apos;i.
                        </p>
                    </div>
                </div>

                {room && (
                    <Alert className="rounded-2xl border-amber-300 bg-amber-50 text-amber-950">
                        <AlertTriangle className="size-4 text-amber-700" />
                        <AlertTitle className="font-semibold text-amber-900">
                            Perhatian: Pembekuan Ruang Ta&apos;aruf ({room.label})
                        </AlertTitle>
                        <AlertDescription className="text-amber-900/90">
                            Mengirim laporan dari ruang obrolan ini akan langsung membekukan ruang ta&apos;aruf (tidak ada pesan baru yang dapat dikirim) selama moderator meninjau bukti yang Anda lampirkan.
                        </AlertDescription>
                    </Alert>
                )}

                <Card className="rounded-2xl border-gray-200 bg-white shadow-xs">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg text-[#1E322B]">
                            <ShieldAlert className="size-5 text-[#125B44]" />
                            Formulir Pengaduan
                        </CardTitle>
                        <CardDescription>
                            Lengkapi detail pelanggaran dengan jujur dan proporsional.
                        </CardDescription>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {/* Subject */}
                            <div className="space-y-2">
                                <Label htmlFor="reported_id">
                                    Pengguna yang Dilaporkan
                                </Label>
                                {eligibleSubjects.length > 0 ? (
                                    <Select
                                        value={reportedId}
                                        onValueChange={setReportedId}
                                    >
                                        <SelectTrigger
                                            id="reported_id"
                                            className="w-full rounded-xl"
                                        >
                                            <SelectValue placeholder="Pilih pengguna..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {eligibleSubjects.map((subject) => (
                                                <SelectItem
                                                    key={subject.id}
                                                    value={String(subject.id)}
                                                >
                                                    {subject.name} (
                                                    {subject.roleLabel})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        id="reported_id"
                                        type="number"
                                        min={1}
                                        value={reportedId}
                                        onChange={(e) =>
                                            setReportedId(e.target.value)
                                        }
                                        placeholder="Masukkan ID pengguna"
                                        className="rounded-xl"
                                    />
                                )}
                                {errors.reported_id && (
                                    <p className="text-xs font-medium text-rose-600">
                                        {errors.reported_id}
                                    </p>
                                )}
                            </div>

                            {/* Category */}
                            <div className="space-y-2">
                                <Label htmlFor="category">
                                    Kategori Pelanggaran
                                </Label>
                                <Select
                                    value={category}
                                    onValueChange={(value) => {
                                        setCategory(value);
                                        if (value !== 'Lainnya') {
                                            setOtherReason('');
                                        }
                                    }}
                                >
                                    <SelectTrigger
                                        id="category"
                                        className="w-full rounded-xl"
                                    >
                                        <SelectValue placeholder="Pilih kategori..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categories.map((cat) => (
                                            <SelectItem key={cat} value={cat}>
                                                {cat}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.category && (
                                    <p className="text-xs font-medium text-rose-600">
                                        {errors.category}
                                    </p>
                                )}
                            </div>

                            {/* Conditional Single-Line Other Reason */}
                            {category === 'Lainnya' && (
                                <div className="space-y-2 rounded-xl border border-[#125B44]/20 bg-[#EAF1EC]/50 p-4">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="other_reason">
                                            Sebutkan Alasan Lainnya (1 baris, maks. 100 karakter)
                                        </Label>
                                        <span className="text-xs text-gray-500">
                                            {otherReason.length}/100
                                        </span>
                                    </div>
                                    <Input
                                        id="other_reason"
                                        type="text"
                                        maxLength={100}
                                        value={otherReason}
                                        onChange={handleOtherReasonChange}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                            }
                                        }}
                                        placeholder="Ringkasan singkat alasan pelaporan..."
                                        className="rounded-xl bg-white"
                                    />
                                    {errors.other_reason && (
                                        <p className="text-xs font-medium text-rose-600">
                                            {errors.other_reason}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Chronology */}
                            <div className="space-y-2">
                                <Label htmlFor="description">
                                    Kronologi Kejadian
                                </Label>
                                <Textarea
                                    id="description"
                                    rows={4}
                                    maxLength={2000}
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    placeholder="Jelaskan kronologi kejadian, ucapan, atau tindakan yang melanggar adab ta'aruf..."
                                    className="rounded-xl"
                                />
                                {errors.description && (
                                    <p className="text-xs font-medium text-rose-600">
                                        {errors.description}
                                    </p>
                                )}
                            </div>

                            {/* E2EE Room Message Picker */}
                            {room && (
                                <div className="space-y-3 rounded-xl border border-gray-200 bg-[#F8F9F5] p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <Label className="flex items-center gap-1.5 text-sm font-semibold text-[#1E322B]">
                                                <MessagesSquare className="size-4 text-[#125B44]" />
                                                Pilih Pesan Bukti dari Obrolan
                                            </Label>
                                            <p className="text-xs text-gray-600">
                                                Pesan didekripsi secara lokal di perangkat Anda. Centang pesan yang relevan untuk dilampirkan ke moderator.
                                            </p>
                                        </div>
                                        <Badge
                                            variant="outline"
                                            className="border-[#125B44]/20 bg-[#EAF1EC] text-[#125B44]"
                                        >
                                            {selectedMessageIds.length} dipilih
                                        </Badge>
                                    </div>

                                    {decrypting ? (
                                        <p className="py-4 text-center text-xs text-gray-500">
                                            Mendekripsi riwayat obrolan secara lokal...
                                        </p>
                                    ) : roomMessages.length === 0 ? (
                                        <p className="py-4 text-center text-xs text-gray-500">
                                            Belum ada pesan di ruang ta&apos;aruf ini.
                                        </p>
                                    ) : (
                                        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                                            {roomMessages.map((msg) => {
                                                const decrypted =
                                                    decryptedMap[msg.id];
                                                const displayText = decrypted
                                                    ? decrypted.plaintext
                                                    : msg.is_encrypted
                                                      ? 'Memuat...'
                                                      : msg.content;
                                                const isChecked =
                                                    selectedMessageIds.includes(
                                                        msg.id,
                                                    );
                                                const canSelect =
                                                    !msg.is_encrypted ||
                                                    decrypted?.ok === true;

                                                return (
                                                    <li
                                                        key={msg.id}
                                                        className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3"
                                                    >
                                                        <Checkbox
                                                            id={`msg-${msg.id}`}
                                                            checked={isChecked}
                                                            disabled={!canSelect}
                                                            onCheckedChange={(
                                                                val,
                                                            ) =>
                                                                toggleMessage(
                                                                    msg.id,
                                                                    val === true,
                                                                )
                                                            }
                                                            className="mt-1"
                                                        />
                                                        <label
                                                            htmlFor={`msg-${msg.id}`}
                                                            className="min-w-0 flex-1 cursor-pointer space-y-1"
                                                        >
                                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                                                <span className="font-semibold text-[#1E322B]">
                                                                    {
                                                                        msg.sender_name
                                                                    }
                                                                </span>
                                                                <span className="text-gray-400">
                                                                    {
                                                                        msg.time_label
                                                                    }
                                                                </span>
                                                                {msg.is_encrypted && (
                                                                    <span className="inline-flex items-center gap-1 rounded bg-[#EAF1EC] px-1.5 py-0.5 text-[10px] font-medium text-[#125B44]">
                                                                        <Lock className="size-2.5" />
                                                                        E2EE
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-sm break-words text-gray-700">
                                                                {displayText}
                                                            </p>
                                                        </label>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}

                                    {errors.evidence_messages && (
                                        <p className="text-xs font-medium text-rose-600">
                                            {errors.evidence_messages}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Screenshot Upload */}
                            <div className="space-y-2">
                                <Label htmlFor="attachment">
                                    Lampiran Tangkapan Layar (Opsional, maks. 5 MB)
                                </Label>
                                <div className="flex flex-wrap items-center gap-3">
                                    <Input
                                        id="attachment"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="rounded-xl file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF1EC] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#125B44]"
                                    />
                                    {attachment && (
                                        <div className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-[#F8F9F5] px-3 py-1.5 text-xs text-[#1E322B]">
                                            <FileImage className="size-3.5 text-[#125B44]" />
                                            <span className="max-w-48 truncate">
                                                {attachment.name}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setAttachment(null)
                                                }
                                                aria-label="Hapus lampiran"
                                                className="text-gray-400 hover:text-rose-600"
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                {errors.attachment && (
                                    <p className="text-xs font-medium text-rose-600">
                                        {errors.attachment}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                                <Button
                                    asChild
                                    type="button"
                                    variant="outline"
                                    className="rounded-xl"
                                >
                                    <Link href="/keamanan">Batal</Link>
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-xl bg-[#125B44] text-white hover:bg-[#0e4835]"
                                >
                                    <Send className="size-4" />
                                    {submitting
                                        ? 'Mengirim Laporan...'
                                        : 'Kirim Laporan'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
