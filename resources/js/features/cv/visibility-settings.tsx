import { router } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { DraftPayload } from './draft';
import { publicationStatus } from './publication-status';
import { audienceLabels, changePublication, readVisibility, saveVisibility } from './visibility';
import type {
    Audience,
    Preferences,
    VisibilityField,
    VisibilityView,
} from './visibility';

type ReadProblem = 'denied' | 'policy' | 'network';
type Recovery = {
    reason: 'conflict' | 'unconfirmed' | 'choices';
    latest?: VisibilityView;
};

const readMessages = {
    denied: 'Pengaturan visibilitas tidak dapat dibuka dengan sesi atau akun ini.',
    policy: 'Pengaturan visibilitas belum tersedia. Coba lagi nanti.',
    network:
        'Pengaturan belum dapat dimuat. Periksa koneksi Anda dan coba lagi.',
};

const recoveryMessages = {
    conflict:
        'Pengaturan tersimpan telah berubah. Pilihan Anda masih ada di sini.',
    unconfirmed:
        'Hasil penyimpanan belum dapat dipastikan. Periksa pengaturan tersimpan sebelum mencoba lagi.',
    choices:
        'Pilihan yang diizinkan mungkin telah berubah. Periksa pengaturan terbaru.',
};

type VisibilityProps = {
    owner: number;
    disabled?: boolean;
    draft?: DraftPayload;
    onView?: (view: VisibilityView) => void;
};

export function VisibilitySettings(props: VisibilityProps) {
    return <OwnerVisibilityDialog key={props.owner} {...props} />;
}

function OwnerVisibilityDialog({
    owner,
    disabled,
    draft,
    onView,
}: VisibilityProps) {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<VisibilityView>();
    const [edits, setEdits] = useState<Preferences>({});
    const [problem, setProblem] = useState<ReadProblem>();
    const [checking, setChecking] = useState(false);
    const [saving, setSaving] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [recovery, setRecovery] = useState<Recovery>();
    const [notice, setNotice] = useState('');
    const [saved, setSaved] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<string[]>([]);
    const privateContent = useRef<HTMLDivElement>(null);
    const busy = useRef(false);
    const checkAfterSave = useRef(false);
    const dirty = Object.keys(edits).length > 0;

    function useView(payload: VisibilityView, nextEdits: Preferences = {}) {
        onView?.(payload);
        setView(payload);
        setEdits(nextEdits);
        setRecovery(undefined);
        setNotice('');
        setFieldErrors([]);
        setSaved(false);
    }

    function clearPrivateState() {
        setView(undefined);
        setEdits({});
        setRecovery(undefined);
        setNotice('');
        setFieldErrors([]);
        setSaved(false);
    }

    const receiveRead = useEffectEvent((payload: VisibilityView) => {
        if (recovery) {
            setRecovery({ ...recovery, latest: payload });
        } else if (view && dirty) {
            const choicesChanged = Object.entries(edits).some(
                ([id, choice]) =>
                    !payload.fields[id]?.options.includes(choice) ||
                    !payload.fields[id].hideable,
            );
            if (view.state_token !== payload.state_token || choicesChanged) {
                setRecovery({ reason: 'conflict', latest: payload });
            } else {
                setView(payload);
                setEdits(
                    Object.fromEntries(
                        Object.entries(edits).filter(
                            ([id, choice]) =>
                                payload.fields[id].desired_visibility !==
                                choice,
                        ),
                    ),
                );
            }
        } else {
            useView(payload);
        }
    });

    const clearRestoredDialog = useEffectEvent(() => {
        clearPrivateState();
        setOpen(false);
    });

    useEffect(() => {
        if (!open) return;
        let request: AbortController | undefined;
        let wasHidden = document.hidden;

        async function load() {
            if (busy.current) {
                checkAfterSave.current = true;
                setChecking(true);
                return;
            }
            request?.abort();
            const current = new AbortController();
            request = current;
            setChecking(true);
            setProblem(undefined);
            try {
                const response = await readVisibility(owner, current.signal);
                if (current.signal.aborted) return;
                if (response.ok) {
                    const payload: VisibilityView = await response.json();
                    if (!current.signal.aborted) {
                        receiveRead(payload);
                        if (privateContent.current)
                            privateContent.current.hidden = false;
                    }
                } else if ([401, 403, 419].includes(response.status)) {
                    clearPrivateState();
                    setProblem('denied');
                } else {
                    setProblem(response.status === 503 ? 'policy' : 'network');
                }
            } catch {
                if (!current.signal.aborted) setProblem('network');
            } finally {
                if (!current.signal.aborted) setChecking(false);
            }
        }

        function hide() {
            if (privateContent.current) privateContent.current.hidden = true;
        }

        function recheck() {
            if (document.hidden) {
                wasHidden = true;
                hide();
            } else if (wasHidden) {
                wasHidden = false;
                void load();
            }
        }

        function onRestore(event: PageTransitionEvent) {
            if (event.persisted) clearRestoredDialog();
        }

        void load();
        document.addEventListener('visibilitychange', recheck);
        window.addEventListener('pagehide', hide);
        window.addEventListener('pageshow', onRestore);
        return () => {
            request?.abort();
            document.removeEventListener('visibilitychange', recheck);
            window.removeEventListener('pagehide', hide);
            window.removeEventListener('pageshow', onRestore);
        };
    }, [attempt, open, owner]);

    useEffect(() => {
        if (!dirty) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = '';
        }
        function stopWarning() {
            window.removeEventListener('beforeunload', warn);
        }
        window.addEventListener('beforeunload', warn);
        window.addEventListener('pagehide', stopWarning, { once: true });
        const stopInertiaWarning = router.on('before', () =>
            window.confirm(
                'Tinggalkan halaman dengan preferensi visibilitas yang belum tersimpan?',
            ),
        );
        return () => {
            stopInertiaWarning();
            stopWarning();
            window.removeEventListener('pagehide', stopWarning);
        };
    }, [dirty]);

    function change(id: string, choice: Audience) {
        if (!view) return;
        setEdits((current) => {
            const next = { ...current };
            if (view.fields[id].desired_visibility === choice) delete next[id];
            else next[id] = choice;
            return next;
        });
        setFieldErrors((current) => current.filter((field) => field !== id));
        setSaved(false);
    }

    function checkLatest() {
        setChecking(true);
        setNotice('');
        setAttempt((current) => current + 1);
    }

    async function save(action?: 'publish' | 'withdraw') {
        if (!view || (action ? dirty : !dirty) || busy.current || recovery || checking || problem)
            return;
        busy.current = true;
        setSaving(true);
        setNotice('');
        setSaved(false);
        setFieldErrors([]);
        try {
            const response = action
                ? await changePublication(owner, view, action, draft)
                : await saveVisibility(owner, view, edits);
            if (response.status !== 200) {
                toast.error(
                    action === 'publish'
                        ? 'Gagal mempublikasikan CV.'
                        : action === 'withdraw'
                          ? 'Gagal menarik publikasi CV.'
                          : 'Gagal menyimpan preferensi visibilitas.',
                    { id: action ? 'cv-publication' : 'cv-visibility' },
                );
            }
            if (response.status === 200) {
                useView(await response.json());
                if (action) {
                    setNotice(action === 'publish' ? 'CV uji diterbitkan.' : 'Publikasi CV ditarik.');
                    toast.success(
                        action === 'publish'
                            ? 'CV berhasil dipublikasikan.'
                            : 'Publikasi CV berhasil ditarik.',
                        { id: 'cv-publication' },
                    );
                } else {
                    setSaved(true);
                    toast.success('Preferensi visibilitas berhasil disimpan.', {
                        id: 'cv-visibility',
                    });
                }
            } else if (action && response.status === 422) {
                setNotice('Lengkapi profil dan semua jawaban wajib, lalu simpan draf.');
            } else if (action && response.status === 403) {
                setNotice('Lengkapi data profil (tanggal lahir, telepon, domisili) sebelum menerbitkan CV.');
            } else if (action && response.status === 409) {
                setNotice('Profil, draf, atau preferensi berubah. Muat ulang halaman dan tinjau kembali.');
            } else if (response.status === 422) {
                const body: { errors?: Record<string, string[]> } =
                    await response.json();
                const ids = Object.keys(view.fields).filter(
                    (id) => body.errors?.['desired_visibility.' + id],
                );
                setFieldErrors(ids);
                setNotice(
                    'Preferensi ditolak. Periksa pilihan yang ditandai atau muat pilihan terbaru.',
                );
                if (ids.length)
                    requestAnimationFrame(() =>
                        document
                            .getElementById('visibility-' + ids[0])
                            ?.focus(),
                    );
            } else if (response.status === 409) {
                setRecovery({ reason: 'conflict' });
            } else if (response.status === 403) {
                setRecovery({ reason: 'choices' });
                checkAfterSave.current = true;
                setChecking(true);
            } else if ([401, 419].includes(response.status)) {
                clearPrivateState();
                setProblem('denied');
            } else if (response.status === 503) {
                setProblem('policy');
                setRecovery({ reason: 'unconfirmed' });
            } else {
                setRecovery({ reason: 'unconfirmed' });
            }
        } catch {
            setRecovery({ reason: 'unconfirmed' });
            toast.error('Koneksi bermasalah. Perubahan belum dapat dipastikan.', {
                id: 'cv-visibility',
            });
        } finally {
            busy.current = false;
            setSaving(false);
            if (checkAfterSave.current) {
                checkAfterSave.current = false;
                checkLatest();
            }
        }
    }

    function decide(latest: VisibilityView, nextEdits?: Preferences) {
        useView(latest, nextEdits);
        if (nextEdits && Object.keys(nextEdits).length) {
            setNotice('Periksa pilihan Anda, lalu pilih Simpan preferensi.');
        }
    }

    const ready = Boolean(view && !checking && !problem);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (busy.current) return;
                if (next) setChecking(true);
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    disabled={disabled}
                    className="self-start"
                >
                    <ShieldCheck aria-hidden /> Atur visibilitas CV
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-3xl">
                <div className="space-y-2 border-b border-border px-4 py-4 pr-12 sm:px-6">
                    <DialogTitle className="text-xl text-emerald-950 dark:text-emerald-100">
                        Visibilitas CV
                    </DialogTitle>
                    <DialogDescription>
                        Atur batas akses untuk setiap informasi CV Anda.
                    </DialogDescription>
                </div>
                <div className="min-h-0 min-w-0 overflow-y-auto px-4 py-4 sm:px-6">
                    {checking && (
                        <p role="status" className="text-sm">
                            Memuat pengaturan visibilitas…
                        </p>
                    )}
                    {!checking && problem && (
                        <div className="space-y-3">
                            <p role="alert" className="text-sm">
                                {readMessages[problem]}
                            </p>
                            {problem === 'network' ||
                            (problem === 'policy' && dirty) ? (
                                <Button variant="outline" onClick={checkLatest}>
                                    Coba lagi
                                </Button>
                            ) : null}
                        </div>
                    )}
                    <div ref={privateContent} hidden={!ready}>
                        {view && ready && (
                            <div className="space-y-4">
                                <VisibilitySummary view={view} />
                                {view.test_publication && !recovery && (
                                    <div className="space-y-2 text-sm">
                                        <p>
                                            Publikasi uji memakai draf tersimpan. Nama dan kota masuk katalog uji.
                                            Pendidikan dan pekerjaan mengikuti preferensi di bawah.
                                            Informasi lainnya hanya untuk Anda.
                                        </p>
                                        {dirty ? (
                                            <p>Simpan preferensi terlebih dahulu.</p>
                                        ) : (
                                            <div className="flex flex-wrap items-center gap-2">
                                                {draft?.draft.lock_version && !view.restriction_only ? (
                                                    <Button disabled={saving} onClick={() => void save('publish')}>
                                                        {view.status === 'published' ? 'Terbitkan ulang CV uji' : 'Terbitkan CV uji'}
                                                    </Button>
                                                ) : !view.restriction_only && (
                                                    <p>Simpan draf terlebih dahulu untuk menerbitkan CV.</p>
                                                )}
                                                {view.status === 'published' && (
                                                    <Button variant="outline" disabled={saving} onClick={() => void save('withdraw')}>
                                                        Tarik publikasi
                                                    </Button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                                {notice && (
                                    <div
                                        role={
                                            fieldErrors.length
                                                ? 'alert'
                                                : 'status'
                                        }
                                        className="space-y-2 rounded-lg border border-border bg-muted p-3 text-sm"
                                    >
                                        <p>{notice}</p>
                                        {notice.startsWith(
                                            'Preferensi ditolak',
                                        ) && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setRecovery({
                                                        reason: 'choices',
                                                    });
                                                    checkLatest();
                                                }}
                                            >
                                                Periksa pilihan terbaru
                                            </Button>
                                        )}
                                    </div>
                                )}
                                {recovery && (
                                    <ReviewChanges
                                        recovery={recovery}
                                        view={view}
                                        edits={edits}
                                        onReload={checkLatest}
                                        onDecide={decide}
                                    />
                                )}
                                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                                    {Object.entries(view.fields).map(
                                        ([id, field]) => (
                                            <VisibilityRow
                                                key={id}
                                                id={id}
                                                field={field}
                                                selected={
                                                    edits[id] ??
                                                    field.desired_visibility
                                                }
                                                locked={
                                                    saving || Boolean(recovery)
                                                }
                                                invalid={fieldErrors.includes(
                                                    id,
                                                )}
                                                onChange={(choice) =>
                                                    change(id, choice)
                                                }
                                            />
                                        ),
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 sm:px-6">
                    <p
                        aria-live="polite"
                        className="text-xs text-muted-foreground"
                    >
                        {saving
                            ? 'Menyimpan…'
                            : ready && saved
                              ? 'Preferensi tersimpan.'
                              : dirty
                                ? 'Ada perubahan yang belum tersimpan.'
                                : ''}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <DialogClose asChild>
                            <Button variant="ghost" disabled={saving}>
                                Tutup
                            </Button>
                        </DialogClose>
                        {ready && (
                            <Button
                                disabled={!dirty || saving || Boolean(recovery)}
                                onClick={() => void save()}
                            >
                                Simpan preferensi
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function VisibilitySummary({ view }: { view: VisibilityView }) {
    const status = publicationStatus(view);

    return (
        <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="font-semibold">
                {view.status === 'unpublished'
                    ? 'CV belum diterbitkan'
                    : view.status === 'withdrawn'
                      ? 'Publikasi telah ditarik'
                      : 'CV diterbitkan · Versi ' + view.publication_version}
            </p>
            {view.status === 'published' && (
                <p className="font-medium">
                    {status.label}. {status.detail}
                </p>
            )}
            {view.status === 'unpublished' ? (
                <p>Preferensi disimpan untuk penerbitan mendatang.</p>
            ) : (
                <p>
                    Izin versi terbit berasal dari versi terakhir. Batas saat
                    ini memperhitungkan aturan sistem dan pembatasan yang sudah
                    berlaku.
                </p>
            )}
            {view.restriction_only && (
                <p className="font-medium">
                    Akun ini hanya dapat memperketat akses CV yang sudah
                    diterbitkan.
                </p>
            )}
            <ul className="space-y-1 text-muted-foreground">
                <li>
                    <strong>Katalog</strong> untuk pihak yang memenuhi syarat
                    akses katalog.
                </li>
                <li>
                    <strong>Akses terbatas</strong> mengikuti aturan hubungan
                    dan persetujuan ta’aruf.
                </li>
                <li>
                    <strong>Hanya Anda</strong> untuk pemilik CV.
                </li>
            </ul>
        </div>
    );
}

function VisibilityRow({
    id,
    field,
    selected,
    locked,
    invalid,
    onChange,
}: {
    id: string;
    field: VisibilityField;
    selected: Audience;
    locked: boolean;
    invalid: boolean;
    onChange: (choice: Audience) => void;
}) {
    const controlId = 'visibility-' + id;
    const errorId = controlId + '-error';
    const editable = field.hideable && field.options.length > 1;

    return (
        <section
            aria-labelledby={controlId + '-label'}
            className="min-w-0 space-y-2 rounded-lg border border-border p-3 text-sm"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                {editable ? (
                    <Label id={controlId + '-label'} htmlFor={controlId}>
                        {field.label}
                    </Label>
                ) : (
                    <h3 id={controlId + '-label'} className="font-semibold">
                        {field.label}
                    </h3>
                )}
                <span className="text-xs text-muted-foreground">
                    {!field.hideable
                        ? 'Wajib · Tetap'
                        : field.required
                          ? 'Wajib diisi · Boleh disembunyikan'
                          : 'Opsional'}
                </span>
            </div>
            {editable ? (
                <select
                    className="min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-base focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-red-500 sm:text-sm"
                    id={controlId}
                    value={selected}
                    disabled={locked}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? errorId : undefined}
                    onChange={(event) =>
                        onChange(event.target.value as Audience)
                    }
                >
                    {field.options.map((option) => (
                        <option key={option} value={option}>
                            {audienceLabels[option]}
                        </option>
                    ))}
                </select>
            ) : (
                <p className="font-medium">
                    {audienceLabels[field.desired_visibility]}
                </p>
            )}
            {invalid && (
                <p id={errorId} className="text-red-700 dark:text-red-300">
                    Pilih audiens yang diizinkan untuk kolom ini.
                </p>
            )}
            <dl className="space-y-1 text-xs text-muted-foreground">
                <AudienceDetail
                    label="Batas sistem"
                    value={field.maximum_visibility}
                />
                {field.authorized_visibility && (
                    <AudienceDetail
                        label="Izin versi terbit"
                        value={field.authorized_visibility}
                    />
                )}
                {field.effective_visibility && (
                    <AudienceDetail
                        label="Batas saat ini"
                        value={field.effective_visibility}
                    />
                )}
            </dl>
            {field.expansion_requires_republication && (
                <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                    Preferensi yang lebih luas memerlukan penerbitan ulang.
                </p>
            )}
        </section>
    );
}

function AudienceDetail({
    label,
    value,
}: {
    label: ReactNode;
    value: Audience;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <dt>{label}</dt>
            <dd className="font-medium text-foreground">
                {audienceLabels[value]}
            </dd>
        </div>
    );
}

function ReviewChanges({
    recovery,
    view,
    edits,
    onReload,
    onDecide,
}: {
    recovery: Recovery;
    view: VisibilityView;
    edits: Preferences;
    onReload: () => void;
    onDecide: (latest: VisibilityView, choices?: Preferences) => void;
}) {
    const latest = recovery.latest;
    const differences = latest
        ? Object.entries(edits).filter(
              ([id, choice]) =>
                  latest.fields[id]?.desired_visibility !== choice,
          )
        : [];
    const retryChoices = latest
        ? Object.fromEntries(
              differences.filter(
                  ([id, choice]) =>
                      latest.fields[id]?.options.includes(choice) &&
                      latest.fields[id].hideable,
              ),
          )
        : {};
    return (
        <div className="space-y-3 rounded-lg border border-amber-400/60 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/50 dark:text-amber-100">
            <p role="alert">{recoveryMessages[recovery.reason]}</p>
            {latest ? (
                <>
                    {differences.length > 0 ? (
                        <ul className="space-y-2">
                            {differences.map(([id, choice]) => (
                                <li key={id}>
                                    <p className="font-semibold">
                                        {latest.fields[id]?.label ??
                                            view.fields[id]?.label}
                                    </p>
                                    <p>
                                        Tersimpan ·{' '}
                                        {latest.fields[id]
                                            ? audienceLabels[
                                                  latest.fields[id]
                                                      .desired_visibility
                                              ]
                                            : 'Tidak tersedia'}
                                    </p>
                                    <p>
                                        Pilihan Anda · {audienceLabels[choice]}
                                        {id in retryChoices
                                            ? ''
                                            : ' · Di luar pilihan yang diizinkan'}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>Pengaturan tersimpan sudah mencakup pilihan Anda.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="outline"
                            onClick={() => onDecide(latest)}
                        >
                            Gunakan pengaturan tersimpan
                        </Button>
                        {Object.keys(retryChoices).length > 0 && (
                            <Button
                                onClick={() => onDecide(latest, retryChoices)}
                            >
                                Terapkan pilihan yang diizinkan
                            </Button>
                        )}
                    </div>
                </>
            ) : (
                <Button variant="outline" onClick={onReload}>
                    Periksa pengaturan tersimpan
                </Button>
            )}
        </div>
    );
}
