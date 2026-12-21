import { BrandLogo } from '@/components/brand-logo';
import { Head, usePage } from "@inertiajs/react";
import { Eye, LockKeyhole } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    accessDenied,
    checkDraftAccess,
    changedAnswers,
    DraftReadError,
    isShown,
    mergeConcurrentAnswers,
    readDraft,
    trimAnswer,
    validateAnswer,
    writeDraft,
} from "@/features/cv/draft";
import type { Answers, DraftPayload } from "@/features/cv/draft";
import {
    AnswerText,
    DraftPreview,
    FieldControl,
    SectionProgress,
} from "@/features/cv/questionnaire";
import { CvBreadcrumbs } from "@/features/cv/breadcrumbs";
import { publicationStatus } from "@/features/cv/publication-status";
import { changePublication, readVisibility } from "@/features/cv/visibility";
import type { VisibilityView } from "@/features/cv/visibility";
import { VisibilitySettings } from "@/features/cv/visibility-settings";
import { onboarding } from "@/routes";
import type { Auth } from "@/types";

export default function CvEditorPage() {
    const { user } = usePage<{ auth: Auth }>().props.auth;
    return <PrivateEditor key={user.id} owner={user.id} backHref={user.homeUrl ?? onboarding.url()} />;
}

function PrivateEditor({ owner, backHref }: { owner: number; backHref: string }) {
    const [initial, setInitial] = useState<DraftPayload>();
    const [denied, setDenied] = useState(false);
    const [checking, setChecking] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [currentSection, setCurrentSection] = useState<string>();
    const content = useRef<HTMLDivElement>(null);
    const previousFocus = useRef<HTMLElement | null>(null);

    useEffect(() => {
        if (checking || loadFailed || denied) return;
        if (document.activeElement === document.body) {
            previousFocus.current?.focus({ preventScroll: true });
        }
        previousFocus.current = null;
    }, [checking, loadFailed, denied]);

    useEffect(() => {
        let request: AbortController | undefined;
        let wasHidden = document.hidden;

        async function checkAccess() {
            request?.abort();
            const current = new AbortController();
            request = current;
            setChecking(true);
            setLoadFailed(false);

            try {
                if (content.current) {
                    await checkDraftAccess(owner, current.signal);
                } else {
                    const payload = await readDraft(owner, current.signal);
                    if (!current.signal.aborted) setInitial(payload);
                }
            } catch (error) {
                if (current.signal.aborted) return;
                if (
                    error instanceof DraftReadError &&
                    accessDenied(error.status)
                ) {
                    setDenied(true);
                    setInitial(undefined);
                } else {
                    setLoadFailed(true);
                }
            } finally {
                if (!current.signal.aborted) setChecking(false);
            }
        }

        function onVisibilityChange() {
            if (document.hidden) {
                wasHidden = true;
                hidePrivateContent();
            } else if (wasHidden) {
                wasHidden = false;
                void checkAccess();
            }
        }

        function hidePrivateContent() {
            request?.abort();
            const active = document.activeElement;
            if (active instanceof HTMLElement && content.current?.contains(active)) {
                previousFocus.current = active;
            }
            // Conceal synchronously, including before a history snapshot.
            if (content.current) content.current.inert = true;
            setChecking(true);
        }

        function reloadRestoredPage(event: PageTransitionEvent) {
            if (event.persisted) window.location.reload();
        }

        if (denied) return;
        if (!wasHidden) void checkAccess();
        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("pagehide", hidePrivateContent);
        window.addEventListener("pageshow", reloadRestoredPage);

        return () => {
            request?.abort();
            document.removeEventListener(
                "visibilitychange",
                onVisibilityChange,
            );
            window.removeEventListener("pagehide", hidePrivateContent);
            window.removeEventListener("pageshow", reloadRestoredPage);
        };
    }, [denied, loadAttempt, owner]);

    return (
        <div className="min-h-screen bg-background">
            <Head title="Lengkapi CV ta’aruf" />
            <header className="border-b border-border bg-card">
                <div className="mx-auto flex min-h-16 max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 sm:px-8">
                    <BrandLogo className="h-7 sm:h-8" />
                </div>
            </header>
            <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-8 sm:py-10">
                <CvBreadcrumbs
                    backHref={backHref}
                    parentLabel={
                        backHref.startsWith("/directory")
                            ? "Direktori"
                            : "Langkah memulai"
                    }
                    current={initial && !denied ? currentSection : undefined}
                />
                <div>
                    <h1 className="font-serif text-3xl font-semibold text-heading sm:text-4xl">
                        Lengkapi CV ta’aruf
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Perubahan disimpan otomatis setelah Anda berhenti
                        mengetik, dan Anda tetap dapat menyimpan draf kapan saja
                        meski sebagian jawaban masih kosong.
                    </p>
                </div>
                {checking && !initial && !denied && (
                    <p role="status" className="text-sm">
                        Memuat draf…
                    </p>
                )}
                {denied && (
                    <p role="alert">
                        Akses ke draf berakhir. Masuk kembali dengan akun
                        pemilik yang memenuhi syarat.
                    </p>
                )}
                {loadFailed && (
                    <div className="space-y-3">
                        <p role="alert">
                            Draf belum dapat dimuat. Periksa koneksi, lalu coba
                            lagi.
                        </p>
                        <Button
                            variant="outline"
                            onClick={() =>
                                setLoadAttempt((attempt) => attempt + 1)
                            }
                        >
                            Muat draf
                        </Button>
                    </div>
                )}
                {initial && !denied && (
                    <div>
                        {checking && (
                            <p role="status" className="fixed inset-x-0 top-1/2 z-10 text-center text-sm text-muted-foreground">
                                Memeriksa akses draf…
                            </p>
                        )}
                        <div
                            ref={content}
                            inert={checking || loadFailed}
                            hidden={loadFailed}
                            className="inert:invisible"
                        >
                            <Editor
                                owner={owner}
                                checking={checking || loadFailed}
                                initial={initial}
                                onSection={setCurrentSection}
                                onDenied={() => {
                                    setInitial(undefined);
                                    setDenied(true);
                                }}
                            />
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

const leaveNotice =
    "Perubahan yang belum tersimpan akan hilang jika Anda meninggalkan halaman ini.";
const AUTO_SAVE_DELAY_MS = 1200;

function Editor({
    owner,
    checking,
    initial,
    onDenied,
    onSection,
}: {
    owner: number;
    checking: boolean;
    initial: DraftPayload;
    onDenied: () => void;
    onSection: (title: string) => void;
}) {
    const [loaded, setLoaded] = useState(initial);
    const [answers, setAnswers] = useState(initial.draft.answers);
    const [step, setStep] = useState(0);
    const [completed, setCompleted] = useState<number[]>([]);
    const [preview, setPreview] = useState(false);
    const [errors, setErrors] = useState<Answers>({});
    const [notice, setNotice] = useState("");
    const [pending, setPending] = useState<
        "manual-save" | "auto-save" | "reload"
    >();
    const [autoSavePaused, setAutoSavePaused] = useState(false);
    const [recovery, setRecovery] = useState<"conflict" | "unconfirmed">();
    const [latest, setLatest] = useState<DraftPayload>();
    const [saveFailed, setSaveFailed] = useState(false);
    const [publication, setPublication] = useState<VisibilityView>();
    const [publishing, setPublishing] = useState(false);
    const busy = useRef(false);
    const answersRef = useRef(answers);
    const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
    );
    const heading = useRef<HTMLHeadingElement>(null);
    const [focus, setFocus] = useState<{ fieldId: string }>();
    const sections = Object.entries(loaded.schema.sections);
    const [, section] = sections[step];
    const edits = changedAnswers(loaded.draft.answers, answers);
    const dirty = Object.keys(edits).length > 0;
    const hasInvalidEditedAnswer = sections.some(([, item]) =>
        Object.entries(item.fields).some(
            ([id, field]) =>
                field.source === "answer" &&
                id in edits &&
                Boolean(validateAnswer(field, answers[id] ?? "")),
        ),
    );

    const sectionTitle = preview ? "Tinjau" : section.title;
    useEffect(() => onSection(sectionTitle), [onSection, sectionTitle]);

    async function loadPublication(signal: AbortSignal) {
        try {
            const response = await readVisibility(owner, signal);
            if (response.ok) setPublication(await response.json());
        } catch {
            // The status badge stays hidden; the visibility dialog reports errors.
        }
    }

    useEffect(() => {
        const request = new AbortController();
        void loadPublication(request.signal);
        return () => request.abort();
    }, [owner]);

    async function publish() {
        if (!publication || dirty || publishing || busy.current) return;
        setPublishing(true);
        const id = "cv-publication";
        try {
            const response = await changePublication(
                owner,
                publication,
                "publish",
                loaded,
            );
            if (response.status === 200) {
                setPublication(await response.json());
                toast.success("CV berhasil dipublikasikan.", { id });
                return;
            }
            let validationMessage: string | undefined;
            if (response.status === 422) {
                const body = (await response.json().catch(() => undefined)) as
                    | { message?: string; errors?: Record<string, string[]> }
                    | undefined;
                validationMessage =
                    body?.message ??
                    Object.values(body?.errors ?? {}).flat()[0];
            }
            toast.error(
                response.status === 422
                    ? validationMessage
                        ? `Gagal mempublikasikan. ${validationMessage}`
                        : "Gagal mempublikasikan. Periksa jawaban wajib dan draf tersimpan."
                    : response.status === 403
                      ? "Gagal mempublikasikan. Lengkapi data profil Anda."
                      : response.status === 409
                        ? "Data telah berubah. Tinjau kembali, lalu coba lagi."
                        : "Gagal mempublikasikan CV. Coba lagi.",
                { id },
            );
            if (response.status === 409)
                await loadPublication(new AbortController().signal);
        } catch {
            toast.error("Koneksi bermasalah. Periksa status publikasi.", { id });
        } finally {
            setPublishing(false);
        }
    }

    function failSave(message: string) {
        setSaveFailed(true);
        toast.error(message, { id: "cv-save" });
    }

    function cancelAutoSave() {
        if (autoSaveTimer.current !== undefined) {
            clearTimeout(autoSaveTimer.current);
            autoSaveTimer.current = undefined;
        }
    }

    useEffect(() => {
        if (!dirty) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = leaveNotice;
        }
        function stopWarning() {
            window.removeEventListener("beforeunload", warn);
        }
        window.addEventListener("beforeunload", warn);
        window.addEventListener("pagehide", stopWarning, { once: true });
        return () => {
            stopWarning();
            window.removeEventListener("pagehide", stopWarning);
        };
    }, [dirty]);

    useEffect(() => {
        const target =
            focus && !preview
                ? document.getElementById("cv-" + focus.fieldId)
                : heading.current;
        target?.focus();
    }, [focus, preview, step]);

    function openSection(index: number) {
        setFocus(undefined);
        setStep(index);
        setPreview(false);
    }

    function showErrors(fieldErrors: Answers) {

        setErrors(fieldErrors);
        const index = sections.findIndex(([, item]) =>
            Object.keys(item.fields).some((id) => fieldErrors[id]),
        );
        if (index === -1) return;
        openSection(index);
        const fieldId = Object.keys(sections[index][1].fields).find(
            (id) => fieldErrors[id],
        );
        if (fieldId) setFocus({ fieldId });
    }

    function acceptDraft(
        payload: DraftPayload,
        nextAnswers = payload.draft.answers,
    ) {
        answersRef.current = nextAnswers;
        setLoaded(payload);
        setAnswers(nextAnswers);
        setErrors({});
        setNotice("");
        setRecovery(undefined);
        setLatest(undefined);
        setSaveFailed(false);
    }

    async function save(
        next = false,
        source: "manual" | "auto" = "manual",
    ) {
        cancelAutoSave();
        if (busy.current || recovery) return;
        busy.current = true;
        setPending(source === "auto" ? "auto-save" : "manual-save");
        setSaveFailed(false);
        if (source === "manual") {
            setNotice("");
            setErrors({});
            setAutoSavePaused(false);
        }
        try {
            const snapshot = answersRef.current;
            const editable = Object.fromEntries(
                sections.flatMap(([, item]) =>
                    Object.entries(item.fields)
                        .filter(
                            ([id, field]) =>
                                field.source === "answer" &&
                                snapshot[id] !== undefined,
                        )
                        .map(([id]) => [id, snapshot[id]]),
                ),
            );
            const response = await writeDraft(
                owner,
                editable,
                loaded.draft.lock_version,
            );

            if (response.status === 204) {
                const persisted = await readDraft(owner);
                const normalized = Object.fromEntries(
                    Object.entries(editable).map(([id, answer]) => [
                        id,
                        trimAnswer(answer),
                    ]),
                );
                if (
                    Object.keys(
                        changedAnswers(normalized, persisted.draft.answers),
                    ).length > 0
                ) {
                    setRecovery("conflict");
                    setLatest(persisted);
                    failSave("Draf gagal disimpan karena telah berubah.");
                    return;
                }
                const merged = mergeConcurrentAnswers(
                    persisted.draft.answers,
                    snapshot,
                    answersRef.current,
                );
                acceptDraft(persisted, merged);
                if (source === "manual" && (!next || dirty))
                    toast.success("Draf berhasil disimpan.", { id: "cv-save" });
                else toast.dismiss("cv-save");
                if (next && source === "manual") {
                    setCompleted((steps) =>
                        steps.includes(step) ? steps : [...steps, step],
                    );
                    if (step === sections.length - 1) setPreview(true);
                    else openSection(step + 1);
                }
            } else if (response.status === 422) {
                setAutoSavePaused(true);
                const body: { errors?: Record<string, string[]> } =
                    await response.json();
                const messages = body.errors ?? {};
                const fieldErrors: Answers = {};
                for (const [, item] of sections) {
                    for (const [id, field] of Object.entries(item.fields)) {
                        if (messages["answers." + id]?.[0]) {
                            fieldErrors[id] =
                                validateAnswer(field, snapshot[id] ?? "") ??
                                "Periksa kembali jawaban ini.";
                        }
                    }
                }
                showErrors(fieldErrors);
                failSave("Draf gagal disimpan. Periksa isian Anda.");
                setNotice(
                    Object.keys(fieldErrors).length
                        ? "Draf gagal disimpan. Periksa jawaban yang ditandai, lalu simpan kembali."
                        : "Draf ditolak. Periksa draf tersimpan sebelum mencoba lagi.",
                );
                if (!Object.keys(fieldErrors).length)
                    setRecovery("unconfirmed");
            } else if (response.status === 409) {
                setRecovery("conflict");
                failSave("Draf gagal disimpan karena telah berubah.");
            } else if (accessDenied(response.status)) {
                onDenied();
            } else if (response.status === 503) {
                setAutoSavePaused(true);
                failSave("Server sedang terganggu. Draf belum tersimpan.");
                setNotice(
                    "Penyimpanan sedang terganggu. Isian Anda masih ada di halaman ini. Coba simpan lagi.",
                );
            } else {
                setRecovery("unconfirmed");
                failSave("Server bermasalah. Penyimpanan belum dapat dipastikan.");
            }
        } catch (error) {
            if (error instanceof DraftReadError && accessDenied(error.status))
                onDenied();
            else {
                setRecovery("unconfirmed");
                failSave("Koneksi bermasalah. Penyimpanan belum dapat dipastikan.");
            }
        } finally {
            busy.current = false;
            setPending(undefined);
        }
    }

    useEffect(() => {
        cancelAutoSave();
        if (
            checking ||
            !dirty ||
            preview ||
            pending ||
            recovery ||
            latest ||
            autoSavePaused ||
            hasInvalidEditedAnswer
        ) {
            return;
        }
        autoSaveTimer.current = setTimeout(() => {
            autoSaveTimer.current = undefined;
            void save(false, "auto");
        }, AUTO_SAVE_DELAY_MS);
        return cancelAutoSave;
    }, [
        answers,
        autoSavePaused,
        checking,
        dirty,
        hasInvalidEditedAnswer,
        latest,
        loaded,
        pending,
        preview,
        recovery,
    ]);

    function advance() {
        if (busy.current || recovery) return;
        const sectionErrors: Answers = {};
        for (const [id, field] of Object.entries(section.fields)) {
            if (!isShown(field, answers)) continue;
            const value =
                (field.source === "profile"
                    ? loaded.profile[id]
                    : answers[id]) ?? "";
            if (field.required && !trimAnswer(value)) {
                sectionErrors[id] =
                    field.source === "profile"
                        ? "Lengkapi data ini di Pengaturan profil untuk melanjutkan."
                        : "Isi jawaban ini untuk melanjutkan.";
            } else if (field.source === "answer") {
                const error = validateAnswer(field, value);
                if (error) sectionErrors[id] = error;
            }
        }
        if (Object.keys(sectionErrors).length) {
            showErrors(sectionErrors);
            toast.error("Periksa jawaban yang ditandai.", { id: "cv-save" });
        } else void save(true);
    }

    async function loadLatest() {
        if (busy.current) return;
        busy.current = true;
        setPending("reload");
        setNotice("");
        try {
            setLatest(await readDraft(owner));
        } catch (error) {
            if (error instanceof DraftReadError && accessDenied(error.status))
                onDenied();
            else
                setNotice(
                    "Draf tersimpan belum dapat dimuat. Periksa koneksi dan coba lagi.",
                );
        } finally {
            busy.current = false;
            setPending(undefined);
        }
    }

    const reviewEdits = latest
        ? Object.keys(edits).filter(
              (id) =>
                  trimAnswer(edits[id]) !== (latest.draft.answers[id] ?? ""),
          )
        : [];

    function useLatest(keepEdits: boolean) {
        if (!latest) return;
        cancelAutoSave();
        const reconciled = { ...latest.draft.answers };
        if (keepEdits) {
            for (const id of reviewEdits) reconciled[id] = edits[id];
        }
        // Applying local edits after a conflict must require explicit manual confirmation.
        setAutoSavePaused(keepEdits);
        acceptDraft(latest, reconciled);
        setCompleted([]);
        setNotice(
            keepEdits
                ? "Periksa perubahan Anda, lalu pilih Simpan draf untuk menyimpannya."
                : "",
        );
    }

    const status = publication && publicationStatus(publication);
    const unpublishedChanges =
        publication?.status === "published" &&
        Boolean(loaded.draft.updated_at && publication.published_at) &&
        Date.parse(loaded.draft.updated_at!) >
            Date.parse(publication.published_at!);

    return (
        <div className="space-y-4">
            {status && (
                <div role="status" className="flex flex-wrap items-center gap-2">
                    <Badge
                        variant={publication.listed ? "default" : "secondary"}
                        className="whitespace-normal"
                    >
                        {status.label}
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                        {unpublishedChanges
                            ? "Perubahan terbaru belum dipublikasikan."
                            : status.detail}
                    </p>
                </div>
            )}
            <SectionProgress
                titles={[...sections.map(([, item]) => item.title), "Tinjau"]}
                current={preview ? sections.length : step}
                completed={completed}
                disabled={Boolean(pending)}
                onSelect={(index) =>
                    index === sections.length
                        ? setPreview(true)
                        : openSection(index)
                }
            />
            <Card className="min-w-0 gap-0 border-border bg-card py-0">
                <CardContent className="space-y-5 p-4 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                            <h2
                                ref={heading}
                                tabIndex={-1}
                                className="text-xl font-semibold"
                            >
                                {preview
                                    ? "Pratinjau draf pribadi"
                                    : section.title}
                            </h2>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                                <LockKeyhole
                                    className="size-4 shrink-0"
                                    aria-hidden
                                />{" "}
                                CV perlu persetujuan Anda untuk dipublikasikan
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {!preview && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setPreview(true)}
                                    disabled={Boolean(pending)}
                                >
                                    <Eye aria-hidden /> Pratinjau
                                </Button>
                            )}
                            {preview && (
                                <VisibilitySettings
                                    owner={owner}
                                    draft={
                                        dirty || recovery || latest
                                            ? undefined
                                            : loaded
                                    }
                                    disabled={Boolean(pending)}
                                    onView={setPublication}
                                />
                            )}
                        </div>
                    </div>
                    {notice && (
                        <p
                            role="alert"
                            className="rounded-md border border-border bg-muted p-3 text-sm"
                        >
                            {notice}
                        </p>
                    )}
                    {recovery && (
                        <div className="space-y-3 rounded-lg border border-amber-400/60 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/50 dark:text-amber-100">
                            <p role="alert">
                                {recovery === "conflict"
                                    ? "Draf di penyimpanan telah berubah. Perubahan Anda masih ada di halaman ini."
                                    : "Hasil penyimpanan belum dapat dipastikan. Periksa draf tersimpan sebelum menyimpan lagi."}
                            </p>
                            {!latest ? (
                                <Button
                                    variant="outline"
                                    disabled={Boolean(pending)}
                                    onClick={() => void loadLatest()}
                                >
                                    {pending === "reload"
                                        ? "Memuat…"
                                        : "Periksa draf tersimpan"}
                                </Button>
                            ) : (
                                <>
                                    {reviewEdits.length > 0 ? (
                                        <>
                                            <p>
                                                Bandingkan jawaban berikut.
                                                Menerapkan isian Anda akan
                                                mengganti jawaban tersimpan
                                                untuk isian ini saat Anda
                                                menyimpan draf.
                                            </p>
                                            <dl className="space-y-2">
                                                {sections
                                                    .flatMap(([, item]) =>
                                                        Object.entries(
                                                            item.fields,
                                                        ),
                                                    )
                                                    .filter(([id]) =>
                                                        reviewEdits.includes(
                                                            id,
                                                        ),
                                                    )
                                                    .map(([id, field]) => (
                                                        <div
                                                            key={id}
                                                            className="border-t border-amber-400/50 pt-2"
                                                        >
                                                            <dt className="font-semibold">
                                                                {field.label}
                                                            </dt>
                                                            <dd>
                                                                Tersimpan{" "}
                                                                <span
                                                                    aria-hidden
                                                                >
                                                                    ·
                                                                </span>{" "}
                                                                <AnswerText
                                                                    value={
                                                                        latest
                                                                            .draft
                                                                            .answers[
                                                                            id
                                                                        ]
                                                                    }
                                                                />
                                                            </dd>
                                                            <dd>
                                                                Isian Anda{" "}
                                                                <span
                                                                    aria-hidden
                                                                >
                                                                    ·
                                                                </span>{" "}
                                                                <AnswerText
                                                                    value={
                                                                        edits[
                                                                            id
                                                                        ]
                                                                    }
                                                                />
                                                            </dd>
                                                        </div>
                                                    ))}
                                            </dl>
                                        </>
                                    ) : (
                                        <p>
                                            {dirty
                                                ? "Draf tersimpan sudah memuat perubahan Anda."
                                                : "Draf tersimpan siap dimuat."}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => useLatest(false)}
                                        >
                                            Gunakan draf tersimpan
                                        </Button>
                                        {reviewEdits.length > 0 && (
                                            <Button
                                                onClick={() => useLatest(true)}
                                            >
                                                Terapkan isian saya
                                            </Button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                    {preview ? (
                        <>
                            {dirty ? (
                                <p
                                    role="status"
                                    className="rounded-lg border border-warning-foreground/25 bg-warning px-3.5 py-2.5 text-sm font-medium text-warning-foreground"
                                >
                                    Pratinjau memuat perubahan yang belum
                                    tersimpan.
                                </p>
                            ) : !loaded.draft.updated_at ? (
                                <p
                                    role="status"
                                    className="rounded-lg border border-border bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground"
                                >
                                    Belum ada draf tersimpan.
                                </p>
                            ) : null}
                            <DraftPreview
                                sections={sections}
                                profile={loaded.profile}
                                answers={answers}
                                onEdit={openSection}
                            />
                        </>
                    ) : (
                        <>
                            {section.description && (
                                <p className="text-sm text-muted-foreground">
                                    {section.description}
                                </p>
                            )}
                            {Object.entries(section.fields)
                                .filter(([, field]) => isShown(field, answers))
                                .map(([id, field]) => (
                                    <FieldControl
                                        key={id}
                                        id={id}
                                        field={field}
                                        value={
                                            (field.source === "profile"
                                                ? loaded.profile[id]
                                                : answers[id]) ?? ""
                                        }
                                        error={errors[id]}
                                        disabled={Boolean(
                                            pending === "manual-save" ||
                                                pending === "reload" ||
                                                latest,
                                        )}
                                        onChange={(value) => {
                                            setAutoSavePaused(false);
                                            setSaveFailed(false);
                                            setCompleted((steps) =>
                                                steps.filter(
                                                    (index) => index !== step,
                                                ),
                                            );
                                            const nextAnswers = {
                                                ...answersRef.current,
                                                [id]: value,
                                            };
                                            // Drop free text that no longer applies.
                                            for (const [
                                                other,
                                                { show_when },
                                            ] of Object.entries(
                                                section.fields,
                                            )) {
                                                if (
                                                    show_when?.field === id &&
                                                    show_when.value !== value
                                                )
                                                    nextAnswers[other] = "";
                                            }
                                            answersRef.current = nextAnswers;
                                            setAnswers(nextAnswers);
                                            setErrors((current) => ({
                                                ...current,
                                                [id]: "",
                                            }));
                                        }}
                                    />
                                ))}
                        </>
                    )}
                </CardContent>
                <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <p
                        aria-live="polite"
                        className="text-xs text-muted-foreground"
                    >
                        {pending === "manual-save" || pending === "auto-save"
                            ? "Menyimpan…"
                            : saveFailed || recovery
                              ? "Gagal Menyimpan"
                              : dirty
                                ? hasInvalidEditedAnswer
                                    ? "Belum Disimpan · periksa jawaban yang tidak valid"
                                    : autoSavePaused || preview
                                      ? "Belum Disimpan"
                                      : "Belum Disimpan · menyimpan otomatis…"
                                : loaded.draft.updated_at
                                  ? "Tersimpan · " +
                                    new Date(
                                        loaded.draft.updated_at,
                                    ).toLocaleString("id-ID", {
                                        dateStyle: "medium",
                                        timeStyle: "short",
                                    })
                                  : "Belum ada draf"}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        {preview ? (
                            <Button
                                variant="ghost"
                                onClick={() => openSection(step)}
                                disabled={Boolean(pending)}
                            >
                                Kembali mengedit
                            </Button>
                        ) : (
                            step > 0 && (
                                <Button
                                    variant="ghost"
                                    onClick={() => openSection(step - 1)}
                                    disabled={Boolean(pending)}
                                >
                                    Sebelumnya
                                </Button>
                            )
                        )}
                        <Button
                            variant="outline"
                            onClick={() => void save()}
                            disabled={Boolean(pending || recovery)}
                        >
                            Simpan draf
                        </Button>
                        {!preview && (
                            <Button
                                onClick={advance}
                                disabled={Boolean(pending || recovery)}
                            >
                                {step === sections.length - 1
                                    ? "Tinjau"
                                    : "Bagian berikutnya"}
                            </Button>
                        )}
                        {preview &&
                            publication?.test_publication &&
                            !publication.restriction_only && (
                                <Button
                                    onClick={() => void publish()}
                                    disabled={Boolean(
                                        pending ||
                                            recovery ||
                                            publishing ||
                                            dirty ||
                                            !loaded.draft.lock_version,
                                    )}
                                >
                                    {publishing
                                        ? "Mempublikasikan…"
                                        : publication.status === "published"
                                          ? "Publikasikan pembaruan"
                                          : "Publikasikan CV"}
                                </Button>
                            )}
                    </div>
                </div>
            </Card>
        </div>
    );
}
