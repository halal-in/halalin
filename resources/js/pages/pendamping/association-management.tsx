import { Head, Link } from "@inertiajs/react";
import { ArrowLeft, UserRoundCheck, UsersRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { management } from "@/actions/App/Http/Controllers/PendampingAssociationController";
import { manage } from "@/actions/App/Http/Controllers/PendampingInvitationController";
import { entry } from "@/actions/App/Http/Controllers/PendampingInvitationRedemptionController";
import { edit } from "@/actions/App/Http/Controllers/Settings/ProfileController";
import { Button } from "@/components/ui/button";
import {
    readAssociation,
    terminateAssociation,
    type Assignment,
    type AssociationRead,
    type Mode,
} from "./association-api";

type View = AssociationRead | { status: "loading" };

const dateFormat = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
});

const card =
    "rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-6";
const button = "w-full bg-emerald-700 text-white hover:bg-emerald-800 sm:w-fit";

function AssignmentRow({
    assignment: {id, name, acceptedAt, eligible},
    onEnd,
    busy,
}: {
    assignment: Assignment;
    onEnd?: (id: number, name: string | null) => void;
    busy: boolean;
}) {
    return (
        <div className="flex flex-wrap items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
                <UserRoundCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
                <p className="font-semibold wrap-anywhere">
                    {name ?? "Nama tidak tersedia"}
                </p>
                <p className="w-fit rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-950 dark:bg-amber-950 dark:text-amber-100">
                    {eligible ? "Memenuhi syarat" : "Menunggu kelayakan"}
                </p>
                <p className="text-sm text-muted-foreground">
                    Diterima{" "}
                    <time dateTime={acceptedAt}>
                        {dateFormat.format(new Date(acceptedAt))} WIB
                    </time>
                </p>
            </div>
            {onEnd && <Button variant="destructive" disabled={busy} onClick={() => onEnd(id, name)}>Akhiri pendampingan</Button>}
        </div>
    );
}

export default function AssociationManagement({
    mode,
    accountContext,
    terminationEnabled,
}: {
    terminationEnabled: boolean;
    mode: Mode;
    accountContext: string;
}) {
    const [openingAccount] = useState(accountContext);
    const [view, setView] = useState<View>({ status: "loading" });
    const pending = useRef<AbortController | null>(null);
    const accessChanged = useRef(false);

    const load = useCallback(async () => {
        if (pending.current || accessChanged.current) return;
        const controller = new AbortController();
        pending.current = controller;
        setView({ status: "loading" });
        const result = await readAssociation(
            mode,
            openingAccount,
            controller.signal,
        );
        if (pending.current !== controller) return;

        pending.current = null;
        accessChanged.current =
            result.status === "account-changed" ||
            result.status === "signed-out" ||
            result.status === "forbidden";
        setView(result);
    }, [mode, openingAccount]);

    function cancelRead() {
        pending.current?.abort();
        pending.current = null;
    }

    useEffect(() => {
        function syncVisibility() {
            if (document.visibilityState === "visible") {
                void load();
            } else {
                cancelRead();
                if (!accessChanged.current) setView({ status: "loading" });
            }
        }

        function hide() {
            cancelRead();
            flushSync(() => setView({ status: "loading" }));
        }

        function show(event: PageTransitionEvent) {
            if (event.persisted) window.location.reload();
        }

        syncVisibility();
        document.addEventListener("visibilitychange", syncVisibility);
        window.addEventListener("focus", syncVisibility);
        window.addEventListener("pagehide", hide);
        window.addEventListener("pageshow", show);
        return () => {
            cancelRead();
            document.removeEventListener("visibilitychange", syncVisibility);
            window.removeEventListener("focus", syncVisibility);
            window.removeEventListener("pagehide", hide);
            window.removeEventListener("pageshow", show);
        };
    }, [load]);

    const participant = mode === "participant";
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState(false);

    async function endAssignment(id: number, name: string | null) {
        if (busy || accessChanged.current || pending.current) return;
        const warning = participant ? " Undangan aktif Anda juga akan dibatalkan." : "";
        if (!window.confirm("Akhiri pendampingan dengan " + (name ?? "akun ini") + "? Kasus terkait akan dijeda. Pendamping pengganti tidak dapat mengakses riwayatnya." + warning)) return;
        setBusy(true);
        setFailure(false);
        try {
            const status = await terminateAssociation(id, openingAccount);
            setFailure(status !== 204 && status !== 409);
        } catch {
            setFailure(true);
        } finally {
            setBusy(false);
            // A focus refresh started before termination may still list the old assignment.
            cancelRead();
            if (document.visibilityState === "visible") void load();
        }
    }

    const rowActions = {busy, onEnd: terminationEnabled ? endAssignment : undefined};
    const title = participant ? "Pendamping saya" : "Peserta dampingan";

    return (
        <main className="min-h-dvh bg-background text-foreground">
            <Head title={title} />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-8 sm:py-10">
                <Link
                    href={edit()}
                    className="inline-flex min-h-9 w-fit items-center gap-2 rounded-sm text-sm font-medium text-emerald-800 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:text-emerald-300"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Kembali ke akun
                </Link>
                <header className="space-y-2">
                    <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
                        {title}
                    </h1>
                    <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                        {participant
                            ? "Lihat status penugasan Pendamping Ta’aruf Anda."
                            : "Lihat peserta yang memilih Anda dan kapasitas pendampingan."}
                    </p>
                </header>
                {failure && <p role="alert">Pengakhiran belum dapat dikonfirmasi. Periksa status penugasan.</p>}

                {view.status === "loading" && (
                    <p className={card} role="status">
                        Memuat penugasan…
                    </p>
                )}

                {view.status === "participant" && (
                    <section
                        className={card}
                        aria-label="Penugasan Pendamping Ta’aruf"
                    >
                        {view.association ? (
                            <AssignmentRow assignment={view.association} {...rowActions} />
                        ) : (
                            <>
                                <h2 className="font-semibold">
                                    Belum ada penugasan Pendamping
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Penugasan tampil setelah Pendamping menerima
                                    undangan Anda.
                                </p>
                            </>
                        )}
                    </section>
                )}

                {view.status === "pendamping" && (
                    <>
                        <section
                            className={card}
                            aria-labelledby="capacity-title"
                        >
                            <h2
                                id="capacity-title"
                                className="flex items-center gap-2 font-semibold"
                            >
                                <UsersRound
                                    aria-hidden="true"
                                    className="size-4 text-emerald-700 dark:text-emerald-300"
                                />
                                Kapasitas pendampingan
                            </h2>
                            <dl className="mt-4 grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                                {(
                                    [
                                        ["Terpakai", view.capacity.used],
                                        ["Tersedia", view.capacity.available],
                                        ["Batas", view.capacity.limit],
                                    ] as const
                                ).map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="rounded-xl border border-border p-2.5 sm:p-3"
                                    >
                                        <dt className="text-xs text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd className="mt-1 text-xl font-semibold tabular-nums">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <p className="mt-3 text-sm text-muted-foreground">
                                Penugasan yang menunggu kelayakan tetap memakai
                                kapasitas.
                            </p>
                        </section>
                        <section
                            aria-labelledby="participants-title"
                            className="space-y-3"
                        >
                            <h2
                                id="participants-title"
                                className="font-semibold"
                            >
                                Daftar peserta
                            </h2>
                            {view.assignments.length === 0 ? (
                                <p className={card}>
                                    Belum ada peserta dampingan.
                                </p>
                            ) : (
                                <ul className="space-y-3">
                                    {view.assignments.map((assignment) => (
                                        <li
                                            className={card}
                                            key={assignment.id}
                                        >
                                            <AssignmentRow assignment={assignment} {...rowActions} />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </>
                )}

                {(view.status === "participant" ||
                    view.status === "pendamping") && (
                    <Button asChild className={button}>
                        <a href={participant ? manage.url() : entry.url()}>
                            {participant
                                ? "Kelola undangan"
                                : "Terima undangan"}
                        </a>
                    </Button>
                )}

                {view.status === "unavailable" && (
                    <div className={card} role="alert">
                        <h2 className="font-semibold">
                            Penugasan tidak dapat dimuat
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Coba lagi untuk mendapatkan data terbaru.
                        </p>
                        <Button
                            className="mt-3"
                            variant="outline"
                            onClick={() => void load()}
                        >
                            Coba lagi
                        </Button>
                    </div>
                )}

                {(view.status === "account-changed" ||
                    view.status === "signed-out" ||
                    view.status === "forbidden") && (
                    <div className={card} role="alert">
                        <h2 className="font-semibold">
                            {view.status === "account-changed"
                                ? "Sesi akun telah berubah."
                                : view.status === "signed-out"
                                  ? "Sesi Anda telah berakhir."
                                  : "Akses pendampingan tidak tersedia."}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {view.status === "forbidden"
                                ? "Periksa peran akun dan konfirmasi email Anda."
                                : "Buka kembali halaman ini dengan akun yang dituju."}
                        </p>
                        <Button className="mt-3" variant="outline" asChild>
                            <a href={management.url()}>
                                {view.status === "signed-out"
                                    ? "Masuk kembali"
                                    : "Buka kembali halaman"}
                            </a>
                        </Button>
                    </div>
                )}
            </div>
        </main>
    );
}

AssociationManagement.layout = () => null;
