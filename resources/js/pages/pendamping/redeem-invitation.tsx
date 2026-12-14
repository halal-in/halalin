import { Form, Head, router } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import {
    assignments,
    management,
} from '@/actions/App/Http/Controllers/PendampingAssociationController';
import {
    entry,
    store,
} from '@/actions/App/Http/Controllers/PendampingInvitationRedemptionController';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { logout, register } from '@/routes';

declare global {
    interface Window {
        takePendampingInvitationCode?: () => string;
    }
}

type RecipientState = 'guest' | 'unconfirmed' | 'ineligible' | 'ready';

type Result =
    | { status: 'accepted' }
    | { status: 'account-changed' }
    | { status: 'unknown'; assignmentsChanged: boolean }
    | { status: 'sign-in' | 'reload' }
    | { status: 'error'; message: string; field?: boolean };

const recovery =
    'Buka kembali tautan asli dari email undangan atau masukkan kode yang dibagikan kepada Anda.';
const unavailable =
    'Undangan ini tidak dapat digunakan oleh akun Anda. Periksa kode dan pastikan Anda masuk dengan email yang diundang.';
const accountHeader = 'X-Pendamping-Redemption-Account';
const contextMismatch = 'account_context_changed';

function continuation(step: 'sign-in' | 'confirm-email') {
    return entry.url({ query: { continue: step } });
}

function accountChanged(response: Response, payload: unknown): boolean {
    return (
        response.status === 409 &&
        payload !== null &&
        typeof payload === 'object' &&
        'code' in payload &&
        payload.code === contextMismatch
    );
}

async function readAssignmentIds(
    accountContext: string,
    signal: AbortSignal,
): Promise<Set<number> | typeof contextMismatch | null> {
    try {
        const response = await fetch(assignments.url(), {
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                [accountHeader]: accountContext,
            },
            mode: 'same-origin',
            credentials: 'same-origin',
            redirect: 'error',
            cache: 'no-store',
            referrerPolicy: 'no-referrer',
            signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
        });
        if (!response.ok && response.status !== 409) return null;
        const data: unknown = await response.json();
        if (accountChanged(response, data)) return contextMismatch;
        if (
            !response.ok ||
            !data ||
            typeof data !== 'object' ||
            !('assignments' in data) ||
            !Array.isArray(data.assignments)
        ) {
            return null;
        }

        return new Set(
            data.assignments.flatMap((item: unknown) =>
                item !== null &&
                typeof item === 'object' &&
                'assignment_id' in item &&
                typeof item.assignment_id === 'number'
                    ? [item.assignment_id]
                    : [],
            ),
        );
    } catch {
        return null;
    }
}

function acceptanceError(response: Response, malformed: boolean): Result {
    switch (response.status) {
        case 401:
            return { status: 'sign-in' };
        case 419:
            return { status: 'reload' };
        case 403:
            return {
                status: 'error',
                message:
                    'Akun ini tidak dapat menerima undangan Pendamping. Periksa peran dan konfirmasi email, lalu buka kembali undangan dengan akun yang dituju.',
            };
        case 409:
            return {
                status: 'error',
                message:
                    'Kapasitas pendampingan akun ini sudah penuh. Penugasan yang sudah ada tetap berlaku.',
            };
        case 422:
            return {
                status: 'error',
                message: malformed
                    ? 'Masukkan 32 karakter sesuai kode pada undangan.'
                    : unavailable,
                field: true,
            };
        case 429: {
            const seconds = Number(response.headers.get('Retry-After'));
            return {
                status: 'error',
                message:
                    seconds > 0
                        ? 'Batas percobaan tercapai. Coba lagi dalam ' +
                          seconds +
                          ' detik.'
                        : 'Batas percobaan tercapai. Coba lagi beberapa saat lagi.',
            };
        }
        default:
            return {
                status: 'error',
                message:
                    'Undangan belum dapat diterima. Penugasan yang sudah ada tetap berlaku. Coba lagi nanti.',
            };
    }
}

export default function RedeemInvitation({
    recipientState,
    recipientAccountContext,
    canRegister,
}: {
    recipientState: RecipientState;
    recipientAccountContext: string | null;
    canRegister: boolean;
}) {
    const [accountContext] = useState(recipientAccountContext);
    const [code, setCode] = useState('');
    const [pending, setPending] = useState(false);
    const [result, setResult] = useState<Result | null>(null);
    const request = useRef<AbortController | null>(null);
    const staleAccount = useRef(false);
    const codeField = useRef<HTMLInputElement>(null);

    useEffect(() => {
        function receiveFragment() {
            const fragment = location.hash;
            if (!fragment) return;
            history.replaceState(
                history.state,
                '',
                location.pathname + location.search,
            );
            const match = /^#code=([0-9a-f]{32})$/.exec(fragment);
            if (match && !request.current && !staleAccount.current) {
                setCode(match[1]);
                setResult(null);
            }
        }

        const captured = window.takePendampingInvitationCode?.();
        if (captured) setCode(captured);
        receiveFragment();

        function hide() {
            request.current?.abort();
            request.current = null;
            flushSync(() => setCode(''));
        }

        function show(event: PageTransitionEvent) {
            if (event.persisted) location.reload();
        }

        window.addEventListener('hashchange', receiveFragment);
        window.addEventListener('pagehide', hide);
        window.addEventListener('pageshow', show);
        return () => {
            window.removeEventListener('hashchange', receiveFragment);
            window.removeEventListener('pagehide', hide);
            window.removeEventListener('pageshow', show);
            request.current?.abort();
            request.current = null;
        };
    }, []);

    useEffect(() => {
        if (result?.status === 'error' && result.field) {
            codeField.current?.focus();
        }
    }, [result]);

    async function accept(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (
            request.current ||
            staleAccount.current ||
            recipientState !== 'ready' ||
            !accountContext
        )
            return;
        const expectedAccount = accountContext;
        const credential = code.trim();
        const controller = new AbortController();
        const { signal } = controller;
        request.current = controller;
        setPending(true);
        setResult(null);

        function invalidateAccountContext() {
            staleAccount.current = true;
            setCode('');
            setResult({ status: 'account-changed' });
        }

        const before = await readAssignmentIds(expectedAccount, signal);
        async function reconcile() {
            setCode('');
            const current = await readAssignmentIds(expectedAccount, signal);
            if (signal.aborted) return;
            if (current === contextMismatch) {
                invalidateAccountContext();
                return;
            }
            setResult({
                status: 'unknown',
                assignmentsChanged:
                    before instanceof Set &&
                    current !== null &&
                    [...current].some((id) => !before.has(id)),
            });
        }

        try {
            if (signal.aborted) return;
            if (before === contextMismatch) {
                invalidateAccountContext();
                return;
            }
            const headers = new Headers({
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'Content-Type': 'application/json',
                [accountHeader]: expectedAccount,
            });
            const cookie = document.cookie
                .split('; ')
                .find((value) => value.startsWith('XSRF-TOKEN='));
            if (cookie) {
                headers.set(
                    'X-XSRF-TOKEN',
                    decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)),
                );
            }

            const response = await fetch(store.url(), {
                method: store().method,
                headers,
                body: JSON.stringify({ code: credential }),
                mode: 'same-origin',
                credentials: 'same-origin',
                cache: 'no-store',
                redirect: 'error',
                referrerPolicy: 'no-referrer',
                signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
            });
            const data: unknown = await response.json().catch(() => null);
            const payload = data && typeof data === 'object' ? data : null;
            if (signal.aborted) return;
            if (accountChanged(response, payload)) {
                invalidateAccountContext();
            } else if (
                response.status === 201 &&
                payload &&
                'status' in payload &&
                payload.status === 'pending_eligibility' &&
                'assignment_id' in payload &&
                Number.isInteger(payload.assignment_id)
            ) {
                setCode('');
                setResult({ status: 'accepted' });
            } else if (
                [401, 403, 409, 419, 422, 429].includes(response.status) ||
                (response.status === 503 &&
                    payload &&
                    'message' in payload &&
                    payload.message ===
                        'The invitation could not be accepted. Try again.')
            ) {
                const errors =
                    payload && 'errors' in payload ? payload.errors : null;
                const malformed = Boolean(
                    errors && typeof errors === 'object' && 'code' in errors,
                );
                if (
                    [401, 403, 419].includes(response.status) ||
                    (response.status === 422 && !malformed)
                ) {
                    setCode('');
                }
                setResult(acceptanceError(response, malformed));
            } else {
                await reconcile();
            }
        } catch {
            if (!signal.aborted) await reconcile();
        } finally {
            if (request.current === controller) {
                request.current = null;
                setPending(false);
            }
        }
    }

    const inputError = result?.status === 'error' && result.field;
    const canAccept =
        recipientState === 'ready' &&
        Boolean(accountContext) &&
        (result === null || result.status === 'error');
    const primary =
        'w-full bg-emerald-700 text-white hover:bg-emerald-800 sm:w-fit';

    return (
        <main className="min-h-dvh bg-background text-foreground">
            <Head title="Undangan Pendamping" />
            <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:px-8 sm:py-12">
                <header className="space-y-2">
                    <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                        Undangan Pendamping
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        Gunakan undangan untuk menjadi Pendamping Ta’aruf.
                        Terima hanya jika Anda bersedia mendampingi.
                    </p>
                </header>
                <aside className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
                    <ShieldCheck
                        className="mt-0.5 size-5 shrink-0"
                        aria-hidden="true"
                    />
                    <div>
                        <h2 className="font-semibold">
                            Peran Pendamping Ta’aruf
                        </h2>
                        <p>
                            Peran ini berbeda dari wali nikah. Setelah Anda
                            menerima, penugasan menunggu pemeriksaan kelayakan
                            sebelum berlaku.
                        </p>
                    </div>
                </aside>

                <div className="space-y-4 rounded-2xl border border-border bg-card p-4 text-card-foreground sm:p-6">
                    {recipientState === 'guest' && (
                        <>
                            <h2 className="font-semibold">
                                Masuk untuk menerima undangan
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Masuk dengan akun Pendamping yang menggunakan
                                email tujuan undangan. Setelah masuk atau
                                mendaftar, buka kembali tautan asli atau
                                masukkan kode undangan.
                            </p>
                            {code && (
                                <div className="space-y-2">
                                    <Label htmlFor="captured-code">
                                        Kode undangan
                                    </Label>
                                    <Input
                                        id="captured-code"
                                        value={code}
                                        readOnly
                                        autoComplete="off"
                                        spellCheck={false}
                                        className="font-mono text-xs sm:text-sm"
                                        onFocus={(event) =>
                                            event.currentTarget.select()
                                        }
                                    />
                                </div>
                            )}
                            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                                <Button asChild className={primary}>
                                    <a href={continuation('sign-in')}>Masuk</a>
                                </Button>
                                {canRegister && (
                                    <Button asChild variant="outline">
                                        <a
                                            href={register.url({
                                                query: { invited: 1 },
                                            })}
                                        >
                                            Daftar sebagai Pendamping
                                        </a>
                                    </Button>
                                )}
                            </div>
                            {!canRegister && (
                                <p
                                    role="status"
                                    className="text-sm text-muted-foreground"
                                >
                                    Pendaftaran sedang tidak tersedia.
                                </p>
                            )}
                        </>
                    )}

                    {recipientState === 'unconfirmed' && (
                        <>
                            <h2 className="font-semibold">
                                Konfirmasi email Anda
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Selesaikan konfirmasi email sebelum menerima
                                undangan. {recovery}
                            </p>
                            <Button asChild className={primary}>
                                <a href={continuation('confirm-email')}>
                                    Buka konfirmasi email
                                </a>
                            </Button>
                        </>
                    )}

                    {recipientState === 'ineligible' && (
                        <>
                            <h2 className="font-semibold">
                                Akun ini tidak dapat menerima undangan
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Gunakan akun Pendamping yang memenuhi syarat dan
                                memakai email tujuan undangan. {recovery}
                            </p>
                        </>
                    )}

                    {canAccept && (
                        <form
                            onSubmit={accept}
                            className="space-y-4"
                            aria-busy={pending}
                        >
                            <div className="space-y-2">
                                <Label htmlFor="invitation-code">
                                    Kode undangan
                                </Label>
                                <Input
                                    id="invitation-code"
                                    ref={codeField}
                                    value={code}
                                    required
                                    autoComplete="off"
                                    spellCheck={false}
                                    readOnly={pending}
                                    aria-invalid={Boolean(inputError)}
                                    aria-describedby={
                                        inputError
                                            ? 'code-hint acceptance-error'
                                            : 'code-hint'
                                    }
                                    className="font-mono text-xs sm:text-sm"
                                    onChange={(event) => {
                                        setCode(event.target.value);
                                        setResult(null);
                                    }}
                                />
                                <p
                                    id="code-hint"
                                    className="text-sm text-muted-foreground"
                                >
                                    Masukkan kode dari undangan yang dikirim ke
                                    email Anda.
                                </p>
                            </div>
                            {result?.status === 'error' && (
                                <p
                                    id="acceptance-error"
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {result.message}
                                </p>
                            )}
                            <Button
                                type="submit"
                                disabled={pending}
                                className={primary}
                            >
                                {pending
                                    ? 'Memeriksa undangan…'
                                    : 'Terima undangan'}
                            </Button>
                        </form>
                    )}

                    {result?.status === 'accepted' && (
                        <div role="status" className="space-y-2">
                            <h2 className="font-semibold">Undangan diterima</h2>
                            <p className="text-sm">
                                Penugasan Anda berstatus{' '}
                                <strong>menunggu kelayakan</strong>. Akses ke CV
                                terlindungi, kasus, dan percakapan belum
                                diberikan.
                            </p>
                        </div>
                    )}

                    {result?.status === 'account-changed' && (
                        <div role="alert" className="space-y-3 text-sm">
                            <h2 className="font-semibold">
                                Sesi akun telah berubah.
                            </h2>
                            <p>
                                Buka kembali undangan dengan akun Pendamping
                                yang dituju.
                            </p>
                            <Button asChild variant="outline">
                                <a href={entry.url()}>Buka kembali undangan</a>
                            </Button>
                        </div>
                    )}

                    {result?.status === 'unknown' && (
                        <div role="alert" className="space-y-2 text-sm">
                            <h2 className="font-semibold">
                                Hasil penerimaan belum dapat dipastikan
                            </h2>
                            {result.assignmentsChanged && (
                                <p>
                                    Daftar penugasan memuat penugasan baru,
                                    tetapi kaitannya dengan undangan ini belum
                                    dapat dipastikan.
                                </p>
                            )}
                            <p>
                                Minta pengundang memeriksa status undangan
                                sebelum mencoba lagi. {recovery}
                            </p>
                        </div>
                    )}

                    {(result?.status === 'sign-in' ||
                        result?.status === 'reload') && (
                        <div className="space-y-3">
                            <p role="alert" className="text-sm">
                                Sesi Anda perlu diperbarui. {recovery}
                            </p>
                            <Button asChild variant="outline">
                                <a
                                    href={
                                        result.status === 'sign-in'
                                            ? continuation('sign-in')
                                            : entry.url()
                                    }
                                >
                                    Lanjutkan
                                </a>
                            </Button>
                        </div>
                    )}
                </div>

                {recipientState === 'ready' &&
                    result?.status !== 'account-changed' &&
                    result?.status !== 'sign-in' && (
                        <Button asChild variant="outline" className="w-fit">
                            <a href={management.url()}>
                                Lihat peserta dampingan
                            </a>
                        </Button>
                    )}

                {recipientState !== 'guest' && result?.status !== 'sign-in' && (
                    <Form
                        {...logout.form()}
                        onBefore={() => {
                            router.flushAll();
                            setCode('');
                        }}
                    >
                        <Button type="submit" variant="outline">
                            Keluar
                        </Button>
                    </Form>
                )}
            </div>
        </main>
    );
}

RedeemInvitation.layout = () => null;
