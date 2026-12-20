import { Head, Link } from "@inertiajs/react";
import { toast } from "sonner";
import {
    ArrowLeft,
    Clipboard,
    ShieldCheck,
    UserRoundCheck,
} from "lucide-react";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { management } from "@/actions/App/Http/Controllers/PendampingAssociationController";
import { manage } from "@/actions/App/Http/Controllers/PendampingInvitationController";
import { edit } from "@/actions/App/Http/Controllers/Settings/ProfileController";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/routes";
import {
    invitationRequest,
    isAccountContextChanged,
    readCredential,
    readSnapshot,
    type Delivery,
    type Operation,
    type Snapshot,
} from "./invitation-api";

type Credential = { code: string; delivery: Delivery; version: string };
type Access = "account-changed" | "expired-session" | "denied";

const accessMessages = {
    "account-changed":
        "Akun yang sedang masuk telah berubah. Buka kembali halaman undangan untuk melanjutkan.",
    "expired-session":
        "Sesi Anda perlu diperbarui. Masuk kembali untuk melanjutkan.",
    denied: "Akun ini tidak dapat mengelola undangan Pendamping.",
};

const statusLabels = {
    none: "Belum ada undangan",
    outstanding: "Undangan aktif",
    expired: "Undangan kedaluwarsa",
};

const deliveryMessages = {
    not_requested: "Kode siap dibagikan.",
    sent: "Email undangan berhasil dikirim.",
    failed: "Email gagal dikirim. Undangan tetap aktif dan kodenya dapat dibagikan.",
};

const dateFormat = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
});

const unknownOutcome =
    "Hasil tindakan belum dapat dipastikan. Periksa status undangan sebelum mencoba lagi.";
const primaryButton =
    "w-full bg-emerald-700 text-white hover:bg-emerald-800 sm:w-fit";

function Panel({ children }: { children: ReactNode }) {
    return (
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-6">
            {children}
        </div>
    );
}

export default function ManageInvitation({
    accountContext,
}: {
    accountContext: string;
}) {
    const [openingAccount] = useState(accountContext);
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
    const [credential, setCredential] = useState<Credential | null>(null);
    const [email, setEmail] = useState("");
    const [method, setMethod] = useState<"code" | "email">("code");
    const [pending, setPending] = useState<Operation["kind"] | "read" | null>(
        "read",
    );
    const [access, setAccess] = useState<Access | null>(null);
    const [readFailed, setReadFailed] = useState(false);
    const [expiresAt, setExpiresAt] = useState<number | null>(null);
    const [fieldError, setFieldError] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [copyStatus, setCopyStatus] = useState("");
    const request = useRef<AbortController | null>(null);
    const accountChanged = useRef(false);
    const emailField = useRef<HTMLInputElement>(null);

    const lockStalePage = useCallback(() => {
        accountChanged.current = true;
        request.current?.abort();
        request.current = null;
        setAccess("account-changed");
        setSnapshot(null);
        setCredential(null);
        setEmail("");
        setMethod("code");
        setPending(null);
        setReadFailed(false);
        setExpiresAt(null);
        setFieldError("");
        setError("");
        setNotice("");
        setCopyStatus("");
    }, []);

    const setResult = useCallback((result: Snapshot, response: Response) => {
        setSnapshot(result);
        const serverTime = Date.parse(response.headers.get("Date") ?? "");
        setExpiresAt(
            result.status === "outstanding"
                ? performance.now() +
                      Date.parse(result.invitation.expires_at) -
                      (Number.isFinite(serverTime) ? serverTime : Date.now())
                : null,
        );
        setCredential((existing) =>
            result.status === "outstanding" &&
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
                    setResult(result, response);
                    return;
                }
                if ([401, 403, 419].includes(response.status)) {
                    setAccess(
                        response.status === 403 ? "denied" : "expired-session",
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
            setExpiresAt(null);
        },
        [lockStalePage, openingAccount, setResult],
    );

    const refresh = useCallback(async () => {
        if (accountChanged.current || request.current) return;
        const controller = new AbortController();
        request.current = controller;
        setPending("read");
        await read(controller);
        if (request.current === controller) {
            request.current = null;
            setPending(null);
        }
    }, [read]);

    useEffect(() => {
        const onReturn = () => {
            if (document.visibilityState === "visible") void refresh();
        };
        const onShow = (event: PageTransitionEvent) => {
            if (event.persisted) void refresh();
        };
        const stopRequest = () => {
            request.current?.abort();
            request.current = null;
        };
        const onHide = () => {
            stopRequest();
            if (accountChanged.current) return;
            flushSync(() => {
                setCredential(null);
                setSnapshot(null);
                setEmail("");
                setCopyStatus("");
                setNotice("");
                setPending("read");
            });
        };

        window.addEventListener("focus", onReturn);
        window.addEventListener("online", onReturn);
        window.addEventListener("pageshow", onShow);
        window.addEventListener("pagehide", onHide);
        void refresh();

        return () => {
            stopRequest();
            window.removeEventListener("focus", onReturn);
            window.removeEventListener("online", onReturn);
            window.removeEventListener("pageshow", onShow);
            window.removeEventListener("pagehide", onHide);
        };
    }, [refresh]);

    useEffect(() => {
        if (!readFailed && expiresAt === null) return;
        const delay = readFailed
            ? 8_000
            : Math.max(1_000, (expiresAt ?? 0) - performance.now() + 1_000);
        const timer = window.setTimeout(() => void refresh(), delay);
        return () => window.clearTimeout(timer);
    }, [expiresAt, pending, readFailed, refresh]);

    useEffect(() => {
        if (fieldError && pending === null) emailField.current?.focus();
    }, [fieldError, pending]);

    async function mutate(operation: Operation) {
        if (accountChanged.current || request.current) return;
        const controller = new AbortController();
        request.current = controller;
        const { signal } = controller;
        setPending(operation.kind);
        setError("");
        setFieldError("");
        setNotice("");
        setCopyStatus("");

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
                operation.kind === "cancel" &&
                status === 200 &&
                result?.status === "none"
            ) {
                setResult(result, response);
                setEmail("");
                setNotice("Undangan dibatalkan.");
                toast.success("Undangan dibatalkan.");
            } else if (
                operation.kind !== "cancel" &&
                status === (operation.kind === "issue" ? 201 : 200) &&
                result?.status === "outstanding" &&
                issued
            ) {
                setResult(result, response);
                setCredential({
                    ...issued,
                    version: result.invitation.version,
                });
                if (operation.kind === "retry") {
                    setNotice(
                        "Kode diperbarui. Kode sebelumnya sudah tidak berlaku.",
                    );
                    toast.success("Kode diperbarui. Kode sebelumnya sudah tidak berlaku.");
                } else {
                    toast.success("Undangan pendamping berhasil dibuat.");
                }
            } else if (status === 422) {
                if (
                    operation.kind === "retry" &&
                    payload?.message ===
                        "Enter the same recipient email used to issue the invitation."
                ) {
                    setFieldError(
                        "Masukkan email penerima yang sama dengan undangan awal.",
                    );
                } else if (
                    payload?.errors &&
                    typeof payload.errors === "object" &&
                    "recipient_email" in payload.errors
                ) {
                    setFieldError("Masukkan alamat email yang valid.");
                } else {
                    setError(
                        "Data undangan ditolak. Periksa status terbaru sebelum melanjutkan.",
                    );
                    await read(controller);
                }
            } else if ([401, 403, 419].includes(status)) {
                setSnapshot(null);
                setCredential(null);
                setAccess(status === 403 ? "denied" : "expired-session");
            } else if (status === 429) {
                const seconds = Number(response.headers.get("Retry-After"));
                setError(
                    seconds > 0
                        ? "Batas percobaan tercapai. Coba lagi dalam " +
                              seconds +
                              " detik."
                        : "Batas percobaan tercapai. Coba lagi beberapa saat lagi.",
                );
            } else {
                if (status === 409) {
                    setError(
                        operation.kind === "issue"
                            ? "Masih ada undangan aktif. Batalkan undangan tersebut sebelum membuat yang baru."
                            : "Undangan telah berubah atau kedaluwarsa. Periksa status terbaru sebelum melanjutkan.",
                    );
                } else if (
                    status === 503 &&
                    payload?.message ===
                        "The invitation could not be updated. Refresh its status and try again."
                ) {
                    setError(
                        "Perubahan undangan gagal disimpan. Periksa status undangan sebelum mencoba lagi.",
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
        if (snapshot.status === "outstanding") {
            void mutate({
                kind: "retry",
                email,
                version: snapshot.invitation.version,
            });
        } else {
            void mutate({ kind: "issue", email, method });
        }
    }

    async function copyCode(code: string) {
        if (accountChanged.current) return;
        try {
            await navigator.clipboard.writeText(code);
            if (!accountChanged.current) {
                setCopyStatus("Kode disalin.");
                toast.success("Kode undangan disalin.");
            }
        } catch {
            if (accountChanged.current) return;
            setCopyStatus(
                "Kode tidak dapat disalin otomatis. Pilih kode untuk menyalinnya.",
            );
            document.getElementById("invitation-code")?.focus();
        }
    }

    const busy = pending !== null;
    const outstanding = snapshot?.status === "outstanding";
    const visibleCredential =
        outstanding && pending === null ? credential : null;

    return (
        <main className="min-h-dvh bg-background text-foreground">
            <Head title="Undang Pendamping" />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:px-8 sm:py-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                        href={edit()}
                        className="inline-flex min-h-9 w-fit items-center gap-2 rounded-sm text-sm font-medium text-emerald-800 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:text-emerald-300"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Kembali ke akun
                    </Link>
                    <Button variant="outline" asChild>
                        <Link href={management()}>Pendamping saya</Link>
                    </Button>
                </div>

                <header className="mb-2 space-y-2">
                    <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                        Undang Pendamping
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                        Undang orang yang Anda percaya untuk mendampingi proses
                        ta’aruf Anda.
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
                            Pendamping Ta’aruf memiliki peran yang berbeda dari
                            wali nikah. Bagikan kode hanya kepada penerima yang
                            Anda undang.
                        </p>
                    </div>
                </aside>

                {access ? (
                    <Panel>
                        <p role="alert">{accessMessages[access]}</p>
                        {access === "account-changed" && (
                            <Button asChild className={primaryButton + " mt-3"}>
                                <a href={manage().url}>
                                    Buka kembali halaman undangan
                                </a>
                            </Button>
                        )}
                        {access === "expired-session" && (
                            <Button asChild className={primaryButton + " mt-3"}>
                                <a href={login().url}>Masuk kembali</a>
                            </Button>
                        )}
                    </Panel>
                ) : (
                    <>
                        <Panel>
                            <div
                                className="flex items-start gap-3"
                                aria-live="polite"
                            >
                                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
                                    <UserRoundCheck
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </span>
                                <div className="min-w-0 space-y-1">
                                    <h2 className="text-sm font-medium text-muted-foreground">
                                        Status undangan
                                    </h2>
                                    <p className="font-semibold">
                                        {snapshot
                                            ? statusLabels[snapshot.status]
                                            : readFailed
                                              ? "Status belum tersedia"
                                              : "Memuat status undangan…"}
                                    </p>
                                    {snapshot?.invitation && (
                                        <p className="text-sm text-muted-foreground">
                                            {outstanding
                                                ? "Berlaku sampai "
                                                : "Kedaluwarsa pada "}
                                            <time
                                                dateTime={
                                                    snapshot.invitation
                                                        .expires_at
                                                }
                                            >
                                                {dateFormat.format(
                                                    new Date(
                                                        snapshot.invitation
                                                            .expires_at,
                                                    ),
                                                )}{" "}
                                                WIB
                                            </time>
                                        </p>
                                    )}
                                    {readFailed && (
                                        <p className="text-sm text-muted-foreground">
                                            Status akan diperiksa kembali secara
                                            otomatis.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </Panel>

                        {error && (
                            <p
                                role="alert"
                                className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
                            >
                                {error}
                            </p>
                        )}
                        <div
                            role="status"
                            className={
                                notice ? "text-sm font-medium" : "sr-only"
                            }
                        >
                            {notice}
                        </div>
                        {visibleCredential && (
                            <Panel>
                                <div className="space-y-3">
                                    <p
                                        role="status"
                                        className={
                                            visibleCredential.delivery ===
                                            "failed"
                                                ? "text-sm font-medium text-amber-900 dark:text-amber-200"
                                                : "text-sm font-medium"
                                        }
                                    >
                                        {
                                            deliveryMessages[
                                                visibleCredential.delivery
                                            ]
                                        }
                                    </p>
                                    <Label htmlFor="invitation-code">
                                        Kode undangan
                                    </Label>
                                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                                        <Input
                                            id="invitation-code"
                                            type="text"
                                            value={visibleCredential.code}
                                            readOnly
                                            spellCheck={false}
                                            autoComplete="off"
                                            className="min-w-0 font-mono text-xs sm:text-sm"
                                            onFocus={(event) =>
                                                event.currentTarget.select()
                                            }
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={busy}
                                            onClick={() =>
                                                void copyCode(
                                                    visibleCredential.code,
                                                )
                                            }
                                        >
                                            <Clipboard aria-hidden="true" />
                                            Salin kode
                                        </Button>
                                    </div>
                                    <p
                                        role="status"
                                        className={
                                            copyStatus
                                                ? "text-sm text-muted-foreground"
                                                : "sr-only"
                                        }
                                    >
                                        {copyStatus}
                                    </p>
                                </div>
                            </Panel>
                        )}

                        {snapshot && (
                            <Panel>
                                <form
                                    noValidate
                                    onSubmit={submit}
                                    className="flex min-w-0 flex-col gap-4"
                                    aria-busy={busy}
                                >
                                    <div className="space-y-1">
                                        <h2 className="font-semibold">
                                            {outstanding
                                                ? "Kirim ulang undangan"
                                                : "Buat undangan"}
                                        </h2>
                                        <p className="text-sm leading-relaxed text-muted-foreground">
                                            {outstanding
                                                ? visibleCredential
                                                    ? "Masukkan email penerima awal. Pengiriman ulang membuat kode baru dan membatalkan kode sebelumnya. Tanggal kedaluwarsa tetap sama."
                                                    : "Untuk mendapatkan kode baru, kirim ulang ke email penerima awal. Kode sebelumnya menjadi tidak berlaku dan tanggal kedaluwarsa tetap sama."
                                                : "Undangan berlaku selama 7 hari dan terikat pada email penerima."}
                                        </p>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="recipient-email">
                                            Email penerima
                                        </Label>
                                        <Input
                                            id="recipient-email"
                                            name="recipient_email"
                                            type="email"
                                            required
                                            autoComplete="off"
                                            spellCheck={false}
                                            placeholder="nama@contoh.id"
                                            value={email}
                                            ref={emailField}
                                            readOnly={busy}
                                            aria-invalid={Boolean(fieldError)}
                                            aria-describedby={
                                                fieldError
                                                    ? "recipient-error"
                                                    : undefined
                                            }
                                            onChange={(event) => {
                                                setEmail(event.target.value);
                                                setFieldError("");
                                            }}
                                        />
                                        {fieldError && (
                                            <p
                                                id="recipient-error"
                                                role="alert"
                                                className="text-sm text-danger-foreground"
                                            >
                                                {fieldError}
                                            </p>
                                        )}
                                    </div>
                                    {!outstanding && (
                                        <fieldset
                                            disabled={busy}
                                            className="min-w-0 space-y-2"
                                        >
                                            <legend className="mb-2 text-sm font-medium">
                                                Cara mengundang
                                            </legend>
                                            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm">
                                                <input
                                                    type="radio"
                                                    name="method"
                                                    value="code"
                                                    checked={method === "code"}
                                                    onChange={() =>
                                                        setMethod("code")
                                                    }
                                                    className="size-4 shrink-0 accent-emerald-700"
                                                />
                                                Buat kode untuk dibagikan
                                            </label>
                                            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm">
                                                <input
                                                    type="radio"
                                                    name="method"
                                                    value="email"
                                                    checked={method === "email"}
                                                    onChange={() =>
                                                        setMethod("email")
                                                    }
                                                    className="size-4 shrink-0 accent-emerald-700"
                                                />
                                                Kirim lewat email
                                            </label>
                                        </fieldset>
                                    )}
                                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                                        <Button
                                            type="submit"
                                            disabled={busy}
                                            className={primaryButton}
                                        >
                                            {pending === "issue" ||
                                            pending === "retry"
                                                ? "Memproses…"
                                                : outstanding
                                                  ? "Kirim ulang dan ganti kode"
                                                  : method === "email"
                                                    ? "Kirim undangan"
                                                    : "Buat kode undangan"}
                                        </Button>
                                        {outstanding && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={busy}
                                                onClick={() =>
                                                    void mutate({
                                                        kind: "cancel",
                                                        version:
                                                            snapshot.invitation
                                                                .version,
                                                    })
                                                }
                                            >
                                                {pending === "cancel"
                                                    ? "Membatalkan…"
                                                    : "Batalkan undangan"}
                                            </Button>
                                        )}
                                    </div>
                                </form>
                            </Panel>
                        )}
                    </>
                )}
            </div>
        </main>
    );
}

ManageInvitation.layout = () => null;
