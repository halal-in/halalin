import { Head, router, usePage } from '@inertiajs/react';
import { FileImage, Lock, MessagesSquare, X } from 'lucide-react';
import {
    type ChangeEvent,
    type FormEvent,
    useEffect,
    useRef,
    useState,
} from 'react';
import { toast } from 'sonner';
import {
    ZawjanCallout,
    ZawjanConsentSummary,
    ZawjanPageHeader,
    ZawjanPrivacyNotice,
} from '@/components/brandykeun/zawjan-primitives';
import { Button } from '@/components/ui/button';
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

    const [step, setStep] = useState<'form' | 'review'>('form');
    const [reportedId, setReportedId] = useState<string>(
        selectedSubjectId
            ? String(selectedSubjectId)
            : eligibleSubjects[0]
              ? String(eligibleSubjects[0].id)
              : '',
    );
    const [category, setCategory] = useState<string>('');
    const [otherReason, setOtherReason] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [attachment, setAttachment] = useState<File | null>(null);
    const [selectedMessageIds, setSelectedMessageIds] = useState<number[]>([]);
    const [decryptedMap, setDecryptedMap] = useState<
        Record<number, DecryptedMessageState>
    >({});
    const [decrypting, setDecrypting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [clientErrors, setClientErrors] = useState<Record<string, string>>(
        {},
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const otherReasonRef = useRef<HTMLInputElement | null>(null);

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
        setClientErrors((prev) => ({ ...prev, other_reason: '' }));
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        setAttachment(file);
    };

    const selectedSubject = eligibleSubjects.find(
        (s) => String(s.id) === reportedId,
    );
    const subjectDisplayName = selectedSubject
        ? `${selectedSubject.name} (${selectedSubject.roleLabel})`
        : reportedId
          ? `Pengguna #${reportedId}`
          : '—';

    const evidenceItems = room
        ? selectedMessageIds
              .map((id) => {
                  const raw = roomMessages.find((m) => m.id === id);
                  const entry = decryptedMap[id];
                  const plaintext = entry?.ok
                      ? entry.plaintext
                      : (raw?.content ?? '');

                  return {
                      message_id: id,
                      sender_name: raw?.sender_name ?? 'Anggota',
                      time_label: raw?.time_label ?? '',
                      plaintext: plaintext.trim(),
                  };
              })
              .filter((item) => item.plaintext !== '')
        : [];

    const toReview = (e: FormEvent) => {
        e.preventDefault();
        const nextErrors: Record<string, string> = {};

        if (!reportedId) {
            nextErrors.reported_id = 'Pilih pengguna yang dilaporkan.';
        }
        if (!category) {
            nextErrors.category = 'Pilih kategori laporan.';
        }
        if (
            category === 'Lainnya' &&
            (otherReason.trim().length === 0 ||
                otherReason.trim().length > 100 ||
                /[\r\n]/.test(otherReason))
        ) {
            nextErrors.other_reason =
                'Tulis alasan dalam satu baris, maksimal 100 karakter.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setClientErrors(nextErrors);
            if (nextErrors.other_reason) {
                otherReasonRef.current?.focus();
            }
            return;
        }

        setClientErrors({});
        setStep('review');
    };

    const sendReport = () => {
        if (submitting) {
            return;
        }

        const payload: Record<string, unknown> = {
            reported_id: reportedId ? Number(reportedId) : '',
            category,
            other_reason: category === 'Lainnya' ? otherReason.trim() : null,
            description: description.trim() || null,
            chat_room_id: room ? room.id : null,
        };

        if (evidenceItems.length > 0) {
            payload.evidence_messages = evidenceItems.map((item) => ({
                message_id: item.message_id,
                plaintext: item.plaintext,
            }));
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
                setStep('form');
                const firstError = Object.values(errs)[0];
                if (firstError) {
                    toast.error(firstError);
                }
            },
        });
    };

    const backHref = room ? `/chat/${room.id}` : '/keamanan';
    const backLabel = room ? 'Kembali ke obrolan' : 'Keamanan';

    return (
        <>
            <Head title="Buat laporan" />

            <div className="mx-auto w-full max-w-3xl space-y-5 text-foreground">
                <ZawjanPageHeader
                    backHref={backHref}
                    backLabel={backLabel}
                    title="Buat laporan"
                    description="Pilih pesan yang akan dikirim sebagai bukti. Moderator hanya dapat meninjau bukti yang Anda kirimkan."
                />

                {room && (
                    <ZawjanCallout
                        tone="warning"
                        title={`Pembekuan ruang ta'aruf (${room.label})`}
                    >
                        Mengirim laporan dari ruang obrolan ini akan langsung
                        membekukan ruang agar tidak ada pesan baru selama
                        moderator meninjau bukti yang Anda lampirkan.
                    </ZawjanCallout>
                )}

                {step === 'review' ? (
                    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
                        <h2 className="font-serif text-xl font-semibold text-heading">
                            Tinjau laporan sebelum dikirim
                        </h2>

                        <ZawjanConsentSummary
                            items={[
                                {
                                    label: 'Pengguna dilaporkan',
                                    value: subjectDisplayName,
                                },
                                {
                                    label: 'Kategori',
                                    value: category || '—',
                                },
                                ...(category === 'Lainnya'
                                    ? [
                                          {
                                              label: 'Alasan lain',
                                              value: otherReason.trim(),
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Keterangan tambahan',
                                    value: description.trim() || '—',
                                },
                                {
                                    label: 'Bukti pesan',
                                    value:
                                        evidenceItems.length > 0
                                            ? `${evidenceItems.length} pesan dipilih`
                                            : 'Tanpa bukti pesan',
                                },
                                ...(attachment
                                    ? [
                                          {
                                              label: 'Lampiran gambar',
                                              value: attachment.name,
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Setelah dikirim',
                                    value: room
                                        ? 'Ruang obrolan dibekukan sementara investigasi moderator'
                                        : 'Laporan profil dikirim ke moderator tanpa membekukan ta’aruf',
                                },
                            ]}
                        />

                        <ZawjanPrivacyNotice title="Ruang lingkup bukti yang dikirim">
                            <p>
                                Hanya pesan yang Anda pilih di bawah beserta
                                detail formulir yang dikirimkan ke moderator.
                            </p>
                            {evidenceItems.length > 0 && (
                                <ul className="mt-2.5 flex flex-col gap-2">
                                    {evidenceItems.map((ev) => (
                                        <li
                                            key={ev.message_id}
                                            className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground [overflow-wrap:anywhere]"
                                        >
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                {ev.sender_name}
                                                {ev.time_label
                                                    ? ` · ${ev.time_label}`
                                                    : ''}
                                            </span>
                                            <span className="mt-0.5 block">
                                                {ev.plaintext}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </ZawjanPrivacyNotice>

                        <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-4 sm:flex-row">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={submitting}
                                onClick={() => setStep('form')}
                                className="rounded-xl"
                            >
                                Kembali ubah
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={submitting}
                                onClick={sendReport}
                                className="cursor-pointer rounded-xl bg-[#B91C1C] hover:bg-[#991B1B]"
                            >
                                {submitting
                                    ? 'Mengirim laporan…'
                                    : 'Kirim laporan'}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <form
                        onSubmit={toReview}
                        noValidate
                        className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
                    >
                        {/* Subject */}
                        <div className="space-y-2">
                            <Label
                                htmlFor="reported_id"
                                className="text-sm font-semibold text-foreground"
                            >
                                Pengguna yang dilaporkan
                            </Label>
                            {eligibleSubjects.length > 0 ? (
                                <Select
                                    value={reportedId}
                                    onValueChange={(value) => {
                                        setReportedId(value);
                                        setClientErrors((prev) => ({
                                            ...prev,
                                            reported_id: '',
                                        }));
                                    }}
                                >
                                    <SelectTrigger
                                        id="reported_id"
                                        className="w-full rounded-xl border-input"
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
                                    onChange={(e) => {
                                        setReportedId(e.target.value);
                                        setClientErrors((prev) => ({
                                            ...prev,
                                            reported_id: '',
                                        }));
                                    }}
                                    placeholder="Masukkan ID pengguna"
                                    className="rounded-xl border-input"
                                />
                            )}
                            {(clientErrors.reported_id ||
                                errors.reported_id) && (
                                <p className="text-xs font-medium text-danger-foreground">
                                    {clientErrors.reported_id ||
                                        errors.reported_id}
                                </p>
                            )}
                        </div>

                        {/* Category Radio Grid (zawjan-1 ReportNewPage pattern) */}
                        <fieldset>
                            <legend className="mb-2 text-sm font-semibold text-foreground">
                                Kategori{' '}
                                <span className="font-medium text-muted-foreground">
                                    (wajib)
                                </span>
                            </legend>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {categories.map((cat) => {
                                    const active = category === cat;
                                    const inputId = `cat-${cat.replace(/\s+/g, '-').toLowerCase()}`;
                                    return (
                                        <label
                                            key={cat}
                                            htmlFor={inputId}
                                            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                                active
                                                    ? 'border-primary bg-secondary font-semibold text-heading'
                                                    : 'border-input bg-card text-foreground hover:border-primary/50'
                                            }`}
                                        >
                                            <input
                                                id={inputId}
                                                type="radio"
                                                name="category"
                                                value={cat}
                                                checked={active}
                                                onChange={() => {
                                                    setCategory(cat);
                                                    setClientErrors((prev) => ({
                                                        ...prev,
                                                        category: '',
                                                    }));
                                                    if (cat !== 'Lainnya') {
                                                        setOtherReason('');
                                                    }
                                                }}
                                                className="h-4 w-4 accent-[#137547]"
                                            />
                                            <span>{cat}</span>
                                        </label>
                                    );
                                })}
                            </div>
                            {(clientErrors.category || errors.category) && (
                                <p
                                    role="alert"
                                    className="mt-1.5 text-xs font-medium text-danger-foreground"
                                >
                                    {clientErrors.category || errors.category}
                                </p>
                            )}
                        </fieldset>

                        {/* Conditional Single-Line Other Reason */}
                        {category === 'Lainnya' && (
                            <div className="space-y-2 rounded-xl border border-primary/20 bg-secondary/50 p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <Label
                                        htmlFor="other_reason"
                                        className="text-sm font-semibold text-heading"
                                    >
                                        Alasan lain{' '}
                                        <span className="text-danger-foreground">
                                            *
                                        </span>
                                    </Label>
                                    <span className="text-xs font-medium text-muted-foreground">
                                        {otherReason.length}/100
                                    </span>
                                </div>
                                <Input
                                    ref={otherReasonRef}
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
                                    placeholder="Satu baris, maksimal 100 karakter..."
                                    className="rounded-xl border-input bg-card"
                                />
                                {(clientErrors.other_reason ||
                                    errors.other_reason) && (
                                    <p
                                        role="alert"
                                        className="text-xs font-medium text-danger-foreground"
                                    >
                                        {clientErrors.other_reason ||
                                            errors.other_reason}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Description */}
                        <div className="space-y-2">
                            <Label
                                htmlFor="description"
                                className="text-sm font-semibold text-foreground"
                            >
                                Ceritakan singkat apa yang terjadi
                            </Label>
                            <Textarea
                                id="description"
                                rows={4}
                                maxLength={2000}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Jelaskan kronologi kejadian secara proporsional..."
                                className="rounded-xl border-input"
                            />
                            {errors.description && (
                                <p className="text-xs font-medium text-danger-foreground">
                                    {errors.description}
                                </p>
                            )}
                        </div>

                        {/* Decrypted E2EE Evidence Picker */}
                        <fieldset className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <legend className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                    <MessagesSquare className="size-4 text-primary" />
                                    Pilih bukti dari percakapan
                                </legend>
                                {room && (
                                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                                        {selectedMessageIds.length} pesan
                                        dipilih
                                    </span>
                                )}
                            </div>
                            <p
                                className="text-xs text-muted-foreground sm:text-sm"
                                aria-live="polite"
                            >
                                {!room
                                    ? 'Tidak ada percakapan yang dipilih. Anda tetap dapat mengirim laporan tanpa bukti pesan.'
                                    : decrypting
                                      ? 'Mendekripsi pesan E2EE di perangkat Anda…'
                                      : roomMessages.length === 0
                                        ? 'Belum ada pesan di ruang ta’aruf ini.'
                                        : 'Pesan didekripsi secara lokal. Centang pesan yang ingin Anda lampirkan ke moderator.'}
                            </p>

                            {room && roomMessages.length > 0 && !decrypting && (
                                <ul className="flex max-h-80 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-border bg-muted p-2.5">
                                    {roomMessages.map((msg) => {
                                        const decrypted = decryptedMap[msg.id];
                                        const displayText = decrypted
                                            ? decrypted.plaintext
                                            : msg.is_encrypted
                                              ? 'Memuat…'
                                              : msg.content;
                                        const isChecked =
                                            selectedMessageIds.includes(msg.id);
                                        const canSelect =
                                            !msg.is_encrypted ||
                                            decrypted?.ok === true;

                                        return (
                                            <li
                                                key={msg.id}
                                                className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 [overflow-wrap:anywhere]"
                                            >
                                                <Checkbox
                                                    id={`msg-${msg.id}`}
                                                    checked={isChecked}
                                                    disabled={!canSelect}
                                                    onCheckedChange={(val) =>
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
                                                        <span className="font-semibold text-foreground">
                                                            {msg.sender_name}
                                                        </span>
                                                        <span className="text-muted-foreground">
                                                            {msg.time_label}
                                                        </span>
                                                        {msg.is_encrypted && (
                                                            <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                                                <Lock className="size-2.5" />
                                                                E2EE
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-sm text-foreground">
                                                        {displayText}
                                                    </p>
                                                </label>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}

                            {errors.evidence_messages && (
                                <p className="text-xs font-medium text-danger-foreground">
                                    {errors.evidence_messages}
                                </p>
                            )}
                        </fieldset>

                        {/* Screenshot Attachment */}
                        <div className="space-y-2">
                            <Label
                                htmlFor="attachment"
                                className="text-sm font-semibold text-foreground"
                            >
                                Lampiran tangkapan layar (opsional, maks. 5 MB)
                            </Label>
                            <div className="flex flex-wrap items-center gap-3">
                                <Input
                                    id="attachment"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                    className="rounded-xl border-input file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary"
                                />
                                {attachment && (
                                    <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground">
                                        <FileImage className="size-3.5 text-primary" />
                                        <span className="max-w-48 truncate">
                                            {attachment.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setAttachment(null)}
                                            aria-label="Hapus lampiran"
                                            className="text-muted-foreground hover:text-danger-foreground"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    </div>
                                )}
                            </div>
                            {errors.attachment && (
                                <p className="text-xs font-medium text-danger-foreground">
                                    {errors.attachment}
                                </p>
                            )}
                        </div>

                        <Button
                            type="submit"
                            className="min-h-11 w-full cursor-pointer rounded-xl bg-[#137547] text-white hover:bg-[#0F5E39] sm:w-fit sm:px-6"
                        >
                            Tinjau laporan
                        </Button>
                    </form>
                )}
            </div>
        </>
    );
}
