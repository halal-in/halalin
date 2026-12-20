import { Clipboard, Check, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    invitationRequest,
    isAccountContextChanged,
    readCredential,
    readSnapshot,
    type Delivery,
    type Operation,
    type Snapshot,
} from '@/pages/pendamping/invitation-api';

type Credential = { code: string; delivery: Delivery; version: string };
type Access = 'account-changed' | 'expired-session' | 'denied';

const accessMessages: Record<Access, string> = {
    'account-changed':
        'Akun yang sedang masuk telah berubah. Muat ulang halaman untuk melanjutkan.',
    'expired-session':
        'Sesi Anda perlu diperbarui. Masuk kembali untuk melanjutkan.',
    denied: 'Akun ini belum dapat membuat kode undangan Pendamping. Pastikan email Anda sudah terverifikasi.',
};

const statusLabels: Record<Snapshot['status'], string> = {
    none: 'Belum ada undangan kode',
    outstanding: 'Undangan kode aktif',
    expired: 'Undangan kode kedaluwarsa',
};

const deliveryMessages: Record<Delivery, string> = {
    not_requested: 'Kode siap dibagikan kepada wali Anda.',
    sent: 'Email undangan berhasil dikirim.',
    failed: 'Email gagal dikirim. Undangan tetap aktif dan kodenya dapat dibagikan.',
};

const dateFormat = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
});

const unknownOutcome =
    'Hasil tindakan belum dapat dipastikan. Periksa status undangan sebelum mencoba lagi.';

interface CodeInvitationPanelProps {
    accountContext: string;
}

export function CodeInvitationPanel({
    accountContext,
}: CodeInvitationPanelProps) {
    const [openingAccount] = useState(accountContext);
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
    const [credential, setCredential] = useState<Credential | null>(null);
    const [email, setEmail] = useState('');
    const [method, setMethod] = useState<'code' | 'email'>('code');
    const [pending, setPending] = useState<Operation['kind'] | 'read' | null>(
        'read',
    );
    const [access, setAccess] = useState<Access | null>(null);
    const [readFailed, setReadFailed] = useState(false);
    const [fieldError, setFieldError] = useState('');
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const request = useRef<AbortController | null>(null);
    const accountChanged = useRef(false);
    const emailField = useRef<HTMLInputElement>(null);

    const lockStalePage = useCallback(() => {
        accountChanged.current = true;
        request.current?.abort();
        request.current = null;
        setAccess('account-changed');
        setSnapshot(null);
        setCredential(null);
        setEmail('');
        setPending(null);
        setReadFailed(false);
        setFieldError('');
        setError('');
    }, []);

    const setResult = useCallback((result: Snapshot) => {
        setSnapshot(result);
        setCredential((existing) =>
            result.status === 'outstanding' &&
            result.invitation.version === existing?.version
                ? existing
                : null,
        );
    }, []);

    const read = useCallback(
        async (controller: AbortController) => {
            const { signal } = controller;
            setReadFailed(false);
            try {
                const { response, payload } = await invitationRequest(
                    openingAccount,
                    signal,
                );
                if (signal.aborted) return;
                if (isAccountContextChanged(response, payload)) {
                    lockStalePage();
                    return;
                }
                const result = response.ok ? readSnapshot(payload) : null;
                if (result) {
                    setAccess(null);
                    setResult(result);
                    return;
                }
                if ([401, 403, 419].includes(response.status)) {
                    setAccess(
                        response.status === 403 ? 'denied' : 'expired-session',
                    );
                } else {
                    setReadFailed(true);
                }
            } catch {
                if (signal.aborted) return;
                setReadFailed(true);
            }
            setSnapshot(null);
            setCredential(null);
        },
        [lockStalePage, openingAccount, setResult],
    );

    const refresh = useCallback(async () => {
        if (accountChanged.current || request.current) return;
        const controller = new AbortController();
        request.current = controller;
        setPending('read');
        await read(controller);
        if (request.current === controller) {
            request.current = null;
            setPending(null);
        }
    }, [read]);

    useEffect(() => {
        const stopRequest = () => {
            request.current?.abort();
            request.current = null;
        };
        const onHide = () => {
            stopRequest();
            if (accountChanged.current) return;
            flushSync(() => {
                setCredential(null);
                setEmail('');
                setPending('read');
            });
        };
        const onShow = (event: PageTransitionEvent) => {
            if (event.persisted) void refresh();
        };

        window.addEventListener('pagehide', onHide);
        window.addEventListener('pageshow', onShow);
        void refresh();

        return () => {
            stopRequest();
            window.removeEventListener('pagehide', onHide);
            window.removeEventListener('pageshow', onShow);
        };
    }, [refresh]);

    useEffect(() => {
        if (fieldError && pending === null) emailField.current?.focus();
    }, [fieldError, pending]);

    async function mutate(operation: Operation) {
        if (accountChanged.current || request.current) return;
        const controller = new AbortController();
        request.current = controller;
        const { signal } = controller;
        setPending(operation.kind);
        setError('');
        setFieldError('');
        setCopied(false);

        try {
            const { response, payload } = await invitationRequest(
                openingAccount,
                signal,
                operation,
            );
            if (signal.aborted) return;
            if (isAccountContextChanged(response, payload)) {
                lockStalePage();
                return;
            }
            const result = readSnapshot(payload);
            const issued = readCredential(payload);
            const status = response.status;

            if (
                operation.kind === 'cancel' &&
                status === 200 &&
                result?.status === 'none'
            ) {
                setResult(result);
                setEmail('');
                toast.success('Undangan kode dibatalkan.');
            } else if (
                operation.kind !== 'cancel' &&
                status === (operation.kind === 'issue' ? 201 : 200) &&
                result?.status === 'outstanding' &&
                issued
            ) {
                setResult(result);
                setCredential({
                    ...issued,
                    version: result.invitation.version,
                });
                toast.success(
                    operation.kind === 'retry'
                        ? 'Kode diperbarui. Kode sebelumnya tidak berlaku.'
                        : 'Kode undangan berhasil dibuat.',
                );
            } else if (status === 422) {
                if (
                    operation.kind === 'retry' &&
                    payload?.message ===
                        'Enter the same recipient email used to issue the invitation.'
                ) {
                    setFieldError(
                        'Masukkan email penerima yang sama dengan undangan awal.',
                    );
                } else if (
                    payload?.errors &&
                    typeof payload.errors === 'object' &&
                    'recipient_email' in payload.errors
                ) {
                    setFieldError('Masukkan alamat email yang valid.');
                } else {
                    setError(
                        'Data undangan ditolak. Periksa status terbaru sebelum melanjutkan.',
                    );
                    await read(controller);
                }
            } else if ([401, 403, 419].includes(status)) {
                setSnapshot(null);
                setCredential(null);
                setAccess(status === 403 ? 'denied' : 'expired-session');
            } else if (status === 429) {
                const seconds = Number(response.headers.get('Retry-After'));
                setError(
                    seconds > 0
                        ? `Batas percobaan tercapai. Coba lagi dalam ${seconds} detik.`
                        : 'Batas percobaan tercapai. Coba lagi beberapa saat lagi.',
                );
            } else {
                if (status === 409) {
                    setError(
                        operation.kind === 'issue'
                            ? 'Masih ada undangan aktif. Batalkan terlebih dahulu sebelum membuat kode baru.'
                            : 'Undangan berubah atau kedaluwarsa. Muat ulang status terbaru.',
                    );
                } else {
                    setError(unknownOutcome);
                }
                setCredential(null);
                await read(controller);
            }
        } catch {
            if (signal.aborted) return;
            setError(unknownOutcome);
            setCredential(null);
            await read(controller);
        } finally {
            if (request.current === controller) {
                request.current = null;
                setPending(null);
            }
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!snapshot) return;
        if (snapshot.status === 'outstanding') {
            void mutate({
                kind: 'retry',
                email,
                version: snapshot.invitation.version,
            });
        } else {
            void mutate({ kind: 'issue', email, method });
        }
    }

    async function copyCode(code: string) {
        if (accountChanged.current) return;
        try {
            await navigator.clipboard.writeText(code);
            if (!accountChanged.current) {
                setCopied(true);
                toast.success('Kode undangan disalin.');
                window.setTimeout(() => setCopied(false), 2500);
            }
        } catch {
            if (accountChanged.current) return;
            toast.error('Tidak dapat menyalin otomatis. Pilih kode secara manual.');
            document.getElementById('pengajuan-invitation-code')?.focus();
        }
    }

    const busy = pending !== null;
    const outstanding = snapshot?.status === 'outstanding';
    const visibleCredential =
        outstanding && pending === null ? credential : null;

    if (access) {
        return (
            <div className="rounded-2xl border border-border bg-card p-6 text-sm text-foreground">
                <p role="alert">{accessMessages[access]}</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                            <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <div>
                            <h3 className="text-base font-bold text-foreground">
                                {snapshot
                                    ? statusLabels[snapshot.status]
                                    : readFailed
                                      ? 'Status belum tersedia'
                                      : 'Memuat status undangan kode…'}
                            </h3>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {snapshot?.invitation
                                    ? `${outstanding ? 'Berlaku sampai' : 'Kedaluwarsa pada'} ${dateFormat.format(new Date(snapshot.invitation.expires_at))} WIB`
                                    : 'Bagikan kode undangan 32 karakter kepada wali yang Anda percaya.'}
                            </p>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void refresh()}
                        className="rounded-xl"
                    >
                        <RefreshCw
                            className={`h-3.5 w-3.5 ${pending === 'read' ? 'animate-spin' : ''}`}
                        />
                        <span>Segarkan</span>
                    </Button>
                </div>

                {error && (
                    <p
                        role="alert"
                        className="mt-4 rounded-xl border border-warning-foreground/30 bg-warning px-4 py-3 text-sm text-warning-foreground"
                    >
                        {error}
                    </p>
                )}

                {visibleCredential && (
                    <div className="mt-5 space-y-2.5 rounded-xl border border-primary/30 bg-secondary/50 p-4">
                        <p className="text-xs font-semibold text-primary">
                            {deliveryMessages[visibleCredential.delivery]}
                        </p>
                        <Label
                            htmlFor="pengajuan-invitation-code"
                            className="text-xs text-muted-foreground"
                        >
                            Kode undangan
                        </Label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                                id="pengajuan-invitation-code"
                                type="text"
                                value={visibleCredential.code}
                                readOnly
                                spellCheck={false}
                                autoComplete="off"
                                className="min-w-0 bg-card font-mono text-xs sm:text-sm"
                                onFocus={(event) => event.currentTarget.select()}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    void copyCode(visibleCredential.code)
                                }
                                className="shrink-0 rounded-xl bg-card"
                            >
                                {copied ? (
                                    <>
                                        <Check className="h-4 w-4 text-primary" />
                                        <span>Disalin</span>
                                    </>
                                ) : (
                                    <>
                                        <Clipboard className="h-4 w-4" />
                                        <span>Salin kode</span>
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                )}

                {snapshot && (
                    <form
                        noValidate
                        onSubmit={submit}
                        className="mt-5 space-y-4"
                        aria-busy={busy}
                    >
                        <div className="space-y-1.5">
                            <h4 className="text-sm font-semibold text-foreground">
                                {outstanding
                                    ? 'Kirim ulang atau ganti kode'
                                    : 'Buat kode undangan baru'}
                            </h4>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                {outstanding
                                    ? 'Masukkan email penerima awal untuk membuat kode baru. Kode sebelumnya akan dibatalkan.'
                                    : 'Kode berlaku selama 7 hari dan terikat pada alamat email wali penerima.'}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="pengajuan-recipient-email">
                                Email wali penerima
                            </Label>
                            <Input
                                id="pengajuan-recipient-email"
                                name="recipient_email"
                                type="email"
                                required
                                autoComplete="off"
                                spellCheck={false}
                                placeholder="wali@contoh.id"
                                value={email}
                                ref={emailField}
                                readOnly={busy}
                                aria-invalid={Boolean(fieldError)}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setFieldError('');
                                }}
                                className="rounded-xl bg-background"
                            />
                            {fieldError && (
                                <p
                                    role="alert"
                                    className="text-xs text-danger-foreground"
                                >
                                    {fieldError}
                                </p>
                            )}
                        </div>

                        {!outstanding && (
                            <fieldset
                                disabled={busy}
                                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                            >
                                <legend className="sr-only">
                                    Metode pengiriman kode
                                </legend>
                                <label
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition-colors ${
                                        method === 'code'
                                            ? 'border-primary bg-secondary/70 font-medium text-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="method"
                                        value="code"
                                        checked={method === 'code'}
                                        onChange={() => setMethod('code')}
                                        className="h-4 w-4 accent-primary"
                                    />
                                    <span>Buat kode untuk disalin</span>
                                </label>
                                <label
                                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm transition-colors ${
                                        method === 'email'
                                            ? 'border-primary bg-secondary/70 font-medium text-foreground'
                                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="method"
                                        value="email"
                                        checked={method === 'email'}
                                        onChange={() => setMethod('email')}
                                        className="h-4 w-4 accent-primary"
                                    />
                                    <span>Kirim lewat email</span>
                                </label>
                            </fieldset>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            <Button
                                type="submit"
                                disabled={busy}
                                className="rounded-xl bg-primary px-5 text-primary-foreground hover:opacity-90"
                            >
                                {pending === 'issue' || pending === 'retry'
                                    ? 'Memproses…'
                                    : outstanding
                                      ? 'Buat ulang kode'
                                      : method === 'email'
                                        ? 'Kirim kode ke email'
                                        : 'Buat kode undangan'}
                            </Button>
                            {outstanding && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                        void mutate({
                                            kind: 'cancel',
                                            version:
                                                snapshot.invitation.version,
                                        })
                                    }
                                    className="rounded-xl"
                                >
                                    <X className="h-4 w-4" />
                                    <span>
                                        {pending === 'cancel'
                                            ? 'Membatalkan…'
                                            : 'Batalkan'}
                                    </span>
                                </Button>
                            )}
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
