import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    Clock,
    FileSearch,
    FileUp,
    IdCard,
    Loader2,
    RefreshCw,
    ScanFace,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Trash2,
    XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
    ZawjanCallout,
    ZawjanPageHeader,
    ZawjanPrivacyNotice,
} from '@/components/brandykeun/zawjan-primitives';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import {
    prepareWatermarkedImage,
    type WatermarkedImageResult,
} from '@/lib/image-watermark';
import {
    analyzeKycImages,
    FACE_MATCH_PASS_THRESHOLD,
    type KycAiAnalysisResult,
    type KycAiEngineStatus,
    type KycAiProgress,
    recheckNikAgainstOcr,
} from '@/lib/kyc-ai';
import type { FlashToast } from '@/types/ui';

interface KycRecord {
    id: number;
    status: 'pending' | 'approved' | 'rejected' | 'reupload';
    verificationMethod: 'auto' | 'manual' | null;
    ocrScore: number | null;
    livenessScore: number | null;
    faceMatchScore: number | null;
    blurScoreKtp: number | null;
    blurScoreSelfie: number | null;
    autoCheckNotes: string[];
    reviewNote: string | null;
    watermarkedAt: string | null;
    submittedAt: string | null;
    ktpPreviewUrl: string | null;
    selfiePreviewUrl: string | null;
}

interface KycVerificationProps {
    kyc: KycRecord | null;
    minimumAge: number;
    isVerified: boolean;
}

type KycDisplayStatus =
    | 'unverified'
    | 'pending'
    | 'approved'
    | 'reupload'
    | 'rejected';

const STATUS_META: Record<
    KycDisplayStatus,
    {
        label: string;
        outcomeTitle: string;
        description: string;
        badgeClass: string;
        iconColor: string;
        icon: typeof ShieldCheck;
    }
> = {
    unverified: {
        label: 'Belum verifikasi',
        outcomeTitle: 'Verifikasi identitas dan usia belum dimulai',
        description:
            'Unggah dokumen KTP asli dan swafoto bersama KTP untuk mengaktifkan lencana Terverifikasi Zawjan.',
        badgeClass: 'border-border bg-muted text-muted-foreground',
        iconColor: 'text-muted-foreground',
        icon: ShieldAlert,
    },
    pending: {
        label: 'Perlu tinjauan manual',
        outcomeTitle: 'Menunggu tinjauan moderator',
        description:
            'Identitas dan usia Anda sedang diperiksa oleh moderator berwenang. Anda tetap dapat mengelola CV, tetapi penjelajahan katalog belum tersedia.',
        badgeClass: 'border-warning-foreground/30 bg-warning text-warning-foreground',
        iconColor: 'text-warning-foreground',
        icon: Clock,
    },
    approved: {
        label: 'Terverifikasi',
        outcomeTitle: 'Identitas dan usia terverifikasi',
        description:
            'Terima kasih. Identitas Anda telah terverifikasi dan lencana Terverifikasi aktif di profil Zawjan.',
        badgeClass: 'border-primary/25 bg-secondary text-primary',
        iconColor: 'text-primary',
        icon: CheckCircle2,
    },
    reupload: {
        label: 'Perlu perbaikan dokumen',
        outcomeTitle: 'Dokumen belum terbaca jelas',
        description:
            'Potret ulang dokumen KTP dan swafoto dengan pencahayaan cukup tanpa pantulan cahaya, lalu unggah kembali.',
        badgeClass: 'border-warning-foreground/30 bg-warning text-warning-foreground',
        iconColor: 'text-warning-foreground',
        icon: AlertTriangle,
    },
    rejected: {
        label: 'Ditolak',
        outcomeTitle: 'Verifikasi tidak dapat diselesaikan',
        description:
            'Kami belum dapat memverifikasi identitas Anda. Periksa catatan di bawah sebelum mengajukan ulang.',
        badgeClass: 'border-danger-foreground/30 bg-danger text-danger-foreground',
        iconColor: 'text-danger-foreground',
        icon: XCircle,
    },
};

export default function KycVerificationPage({
    kyc,
    minimumAge,
    isVerified,
}: KycVerificationProps) {
    const { user } = useAuth();
    const { errors } = usePage<{ errors: Record<string, string> }>().props;

    const [nik, setNik] = useState('');
    const [rawKtpFile, setRawKtpFile] = useState<File | null>(null);
    const [rawSelfieFile, setRawSelfieFile] = useState<File | null>(null);
    const [ktpAsset, setKtpAsset] = useState<WatermarkedImageResult | null>(
        null,
    );
    const [selfieAsset, setSelfieAsset] =
        useState<WatermarkedImageResult | null>(null);
    const [processingKind, setProcessingKind] = useState<
        'ktp' | 'selfie' | null
    >(null);
    const [aiStatus, setAiStatus] = useState<KycAiEngineStatus>('idle');
    const [aiProgress, setAiProgress] = useState<KycAiProgress | null>(null);
    const [aiResult, setAiResult] = useState<KycAiAnalysisResult | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const ktpInputRef = useRef<HTMLInputElement | null>(null);
    const ktpCameraRef = useRef<HTMLInputElement | null>(null);
    const selfieInputRef = useRef<HTMLInputElement | null>(null);
    const selfieCameraRef = useRef<HTMLInputElement | null>(null);
    const previewUrlsRef = useRef<{ ktp?: string; selfie?: string }>({});
    const nikRef = useRef('');
    const analysisRunIdRef = useRef(0);

    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as FlashToast | undefined;
            if (data) {
                toast[data.type](data.message);
            }
        });
    }, []);

    useEffect(() => {
        const urls = previewUrlsRef.current;
        return () => {
            if (urls.ktp) URL.revokeObjectURL(urls.ktp);
            if (urls.selfie) URL.revokeObjectURL(urls.selfie);
        };
    }, []);

    const runAiAnalysis = useCallback(
        async (
            ktpFile: File,
            selfieFile: File,
            blurScoreKtp?: number,
            blurScoreSelfie?: number,
        ) => {
            const runId = ++analysisRunIdRef.current;
            const initialNik = nikRef.current;

            setAiStatus('running');
            setAiProgress({
                stage: 'loading_models',
                message: 'Memuat model deteksi wajah…',
            });

            const result = await analyzeKycImages({
                ktpFile,
                selfieFile,
                nik: initialNik,
                blurScoreKtp,
                blurScoreSelfie,
                onProgress: (progress) => {
                    if (analysisRunIdRef.current === runId) {
                        setAiProgress(progress);
                    }
                },
            });

            if (analysisRunIdRef.current !== runId) {
                return;
            }

            let finalResult = result;
            const latestNik = nikRef.current;
            if (
                result.engineStatus === 'completed' &&
                result.ocrScore !== null &&
                latestNik !== initialNik
            ) {
                const rechecked = recheckNikAgainstOcr(
                    result.ocrRawText,
                    latestNik,
                    {
                        ktpFaceDetected: result.ktpFaceDetected,
                        selfieFaceDetected: result.selfieFaceDetected,
                        selfieKtpDetected: result.selfieKtpDetected,
                        faceMatchScore: result.faceMatchScore,
                        blurScoreKtp,
                    },
                );
                finalResult = {
                    ...result,
                    ocrNikMatched: rechecked.ocrNikMatched,
                    ktpLooksAuthentic: rechecked.ktpLooksAuthentic,
                    ocrScore: rechecked.ocrScore,
                    extractedData: rechecked.extractedData,
                    warnings: rechecked.warnings,
                };
            }

            setAiResult(finalResult);
            setAiStatus(finalResult.engineStatus);
        },
        [],
    );

    useEffect(() => {
        if (!rawKtpFile || !rawSelfieFile) {
            return;
        }

        void runAiAnalysis(
            rawKtpFile,
            rawSelfieFile,
            ktpAsset?.blurScore,
            selfieAsset?.blurScore,
        );
    }, [
        rawKtpFile,
        rawSelfieFile,
        ktpAsset?.blurScore,
        selfieAsset?.blurScore,
        runAiAnalysis,
    ]);

    const displayStatus: KycDisplayStatus = kyc
        ? kyc.status
        : isVerified
          ? 'approved'
          : 'unverified';
    const meta = STATUS_META[displayStatus];
    const StatusIcon = meta.icon;

    const handleNikChange = (rawValue: string) => {
        const cleaned = rawValue.replace(/\D/g, '').slice(0, 16);
        setNik(cleaned);
        nikRef.current = cleaned;

        setAiResult((prev) => {
            if (
                !prev ||
                prev.engineStatus !== 'completed' ||
                prev.ocrScore === null
            ) {
                return prev;
            }

            const rechecked = recheckNikAgainstOcr(prev.ocrRawText, cleaned, {
                ktpFaceDetected: prev.ktpFaceDetected,
                selfieFaceDetected: prev.selfieFaceDetected,
                selfieKtpDetected: prev.selfieKtpDetected,
                faceMatchScore: prev.faceMatchScore,
                blurScoreKtp: ktpAsset?.blurScore,
            });

            return {
                ...prev,
                ocrNikMatched: rechecked.ocrNikMatched,
                ktpLooksAuthentic: rechecked.ktpLooksAuthentic,
                ocrScore: rechecked.ocrScore,
                extractedData: rechecked.extractedData,
                warnings: rechecked.warnings,
            };
        });
    };

    const handleFileSelect = async (
        kind: 'ktp' | 'selfie',
        file: File | undefined,
    ) => {
        if (!file) return;

        setProcessingKind(kind);
        try {
            const result = await prepareWatermarkedImage(file, user?.id ?? 0);

            if (kind === 'ktp') {
                if (previewUrlsRef.current.ktp) {
                    URL.revokeObjectURL(previewUrlsRef.current.ktp);
                }
                previewUrlsRef.current.ktp = result.previewUrl;
                setKtpAsset(result);
                setRawKtpFile(file);
            } else {
                if (previewUrlsRef.current.selfie) {
                    URL.revokeObjectURL(previewUrlsRef.current.selfie);
                }
                previewUrlsRef.current.selfie = result.previewUrl;
                setSelfieAsset(result);
                setRawSelfieFile(file);
            }

            analysisRunIdRef.current += 1;
            setAiResult(null);
            setAiStatus('idle');
            setAiProgress(null);
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Gagal memproses gambar. Pastikan berkas berupa JPG/PNG/WEBP.';
            toast.error(message);
        } finally {
            setProcessingKind(null);
        }
    };

    const clearAsset = (kind: 'ktp' | 'selfie') => {
        analysisRunIdRef.current += 1;
        setAiResult(null);
        setAiStatus('idle');
        setAiProgress(null);

        if (kind === 'ktp') {
            if (previewUrlsRef.current.ktp) {
                URL.revokeObjectURL(previewUrlsRef.current.ktp);
                previewUrlsRef.current.ktp = undefined;
            }
            setKtpAsset(null);
            setRawKtpFile(null);
            if (ktpInputRef.current) ktpInputRef.current.value = '';
            if (ktpCameraRef.current) ktpCameraRef.current.value = '';
        } else {
            if (previewUrlsRef.current.selfie) {
                URL.revokeObjectURL(previewUrlsRef.current.selfie);
                previewUrlsRef.current.selfie = undefined;
            }
            setSelfieAsset(null);
            setRawSelfieFile(null);
            if (selfieInputRef.current) selfieInputRef.current.value = '';
            if (selfieCameraRef.current) selfieCameraRef.current.value = '';
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!ktpAsset || !selfieAsset) {
            toast.error('Unggah foto KTP dan foto selfie terlebih dahulu.');
            return;
        }

        const formData = new FormData();
        formData.append('nik', nik.trim());
        formData.append('ktp', ktpAsset.file);
        formData.append('selfie', selfieAsset.file);
        formData.append('client_blur_ktp', String(ktpAsset.blurScore));
        formData.append('client_blur_selfie', String(selfieAsset.blurScore));
        formData.append('client_watermarked', '1');

        if (aiResult) {
            formData.append(
                'ai_ktp_face_detected',
                aiResult.ktpFaceDetected ? '1' : '0',
            );
            formData.append(
                'ai_selfie_face_detected',
                aiResult.selfieFaceDetected ? '1' : '0',
            );
            formData.append(
                'ai_selfie_ktp_detected',
                aiResult.selfieKtpDetected ? '1' : '0',
            );
            if (aiResult.faceMatchScore !== null) {
                formData.append(
                    'ai_face_match_score',
                    String(aiResult.faceMatchScore),
                );
            }
            if (aiResult.livenessScore !== null) {
                formData.append(
                    'ai_liveness_score',
                    String(aiResult.livenessScore),
                );
            }
            if (aiResult.ocrScore !== null) {
                formData.append('ai_ocr_score', String(aiResult.ocrScore));
            }
            formData.append(
                'ai_ocr_nik_matched',
                aiResult.ocrNikMatched ? '1' : '0',
            );
            formData.append(
                'ai_ktp_authentic',
                aiResult.ktpLooksAuthentic ? '1' : '0',
            );
            if (aiResult.extractedData.nik) {
                formData.append('ai_ocr_nik', aiResult.extractedData.nik);
            }
            if (aiResult.extractedData.name) {
                formData.append('ai_ocr_name', aiResult.extractedData.name);
            }
            if (aiResult.extractedData.birth) {
                formData.append('ai_ocr_birth', aiResult.extractedData.birth);
            }
            if (aiResult.extractedData.marital) {
                formData.append(
                    'ai_ocr_marital',
                    aiResult.extractedData.marital,
                );
            }
            if (aiResult.extractedData.gender) {
                formData.append('ai_ocr_gender', aiResult.extractedData.gender);
            }
            for (const warning of aiResult.warnings) {
                formData.append('ai_warnings[]', warning);
            }
        } else {
            formData.append('ai_ktp_face_detected', '0');
            formData.append('ai_selfie_face_detected', '0');
            formData.append('ai_selfie_ktp_detected', '0');
            formData.append('ai_ocr_nik_matched', '0');
            formData.append('ai_ktp_authentic', '0');
            formData.append(
                'ai_warnings[]',
                'Pra-pemeriksaan AI belum selesai saat pengajuan dikirim; diteruskan ke Tinjauan Manual Moderator EAAA.',
            );
        }

        router.post('/verifikasi', formData, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => setSubmitting(true),
            onFinish: () => setSubmitting(false),
            onSuccess: () => {
                analysisRunIdRef.current += 1;
                setNik('');
                nikRef.current = '';
                clearAsset('ktp');
                clearAsset('selfie');
            },
            onError: (formErrors) => {
                const first = Object.values(formErrors)[0];
                if (first) toast.error(first);
            },
        });
    };

    const showUploadForm = displayStatus !== 'approved';
    const ktpSharpEnough = ktpAsset
        ? ktpAsset.blurScore >= 45 &&
          ktpAsset.width >= 600 &&
          ktpAsset.height >= 400
        : true;
    const selfieSharpEnough = selfieAsset
        ? selfieAsset.blurScore >= 45 &&
          selfieAsset.width >= 400 &&
          selfieAsset.height >= 400
        : true;

    return (
        <>
            <Head title="Verifikasi identitas dan usia" />

            <div className="mx-auto max-w-5xl space-y-6 wrap-anywhere text-foreground">
                <ZawjanPageHeader
                    backHref="/settings/profile"
                    backLabel="Kembali"
                    title="Verifikasi identitas dan usia"
                    description={`Lengkapi pemeriksaan identitas (usia minimal ${minimumAge} tahun). Foto Anda otomatis diberi watermark diagonal KHUSUS VERIFIKASI ZAWJAN di perangkat sebelum diunggah privat.`}
                />

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
                    <div className="min-w-0 space-y-6">
                        {/* Outcome / Current Status Card (zawjan-1 Outcome pattern) */}
                        <section
                            aria-label="Status verifikasi saat ini"
                            className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6"
                        >
                            <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left">
                                <div className="flex flex-1 flex-col items-center gap-3 sm:flex-row sm:items-start">
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted ring-1 ring-border">
                                        <StatusIcon
                                            className={`h-6 w-6 ${meta.iconColor}`}
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                                            <span
                                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                                            >
                                                {meta.label}
                                            </span>
                                            {kyc?.verificationMethod && (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                                                    <Sparkles className="h-3 w-3 text-primary" />
                                                    {kyc.verificationMethod ===
                                                    'auto'
                                                        ? 'Pemeriksaan Otomatis'
                                                        : 'Tinjauan Moderator'}
                                                </span>
                                            )}
                                        </div>
                                        <h2
                                            className={
                                                displayStatus === 'pending'
                                                    ? 'mt-2 font-serif text-xl font-bold text-red-700 dark:text-red-300'
                                                    : 'mt-2 font-serif text-xl font-semibold text-heading'
                                            }
                                        >
                                            {meta.outcomeTitle}
                                        </h2>
                                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                                            {meta.description}
                                        </p>
                                        {kyc?.submittedAt && (
                                            <p className="mt-1.5 text-xs text-muted-foreground">
                                                Diajukan pada {kyc.submittedAt}{' '}
                                                WIB
                                                {kyc.watermarkedAt
                                                    ? ' · Terproteksi Watermark'
                                                    : ''}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {kyc &&
                                (kyc.ocrScore !== null ||
                                    kyc.livenessScore !== null ||
                                    kyc.faceMatchScore !== null) && (
                                    <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-border pt-4 sm:grid-cols-3">
                                        <div className="rounded-xl border border-border bg-muted px-3 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                Skor KTP
                                            </span>
                                            <span className="text-base font-bold text-heading">
                                                {kyc.ocrScore !== null
                                                    ? `${kyc.ocrScore}%`
                                                    : '—'}
                                            </span>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted px-3 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                Skor Swafoto
                                            </span>
                                            <span className="text-base font-bold text-heading">
                                                {kyc.livenessScore !== null
                                                    ? `${kyc.livenessScore}%`
                                                    : '—'}
                                            </span>
                                        </div>
                                        <div className="rounded-xl border border-border bg-muted px-3 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                Kemiripan Wajah
                                            </span>
                                            <span className="text-base font-bold text-heading">
                                                {kyc.faceMatchScore !== null
                                                    ? `${kyc.faceMatchScore}%`
                                                    : '—'}
                                            </span>
                                        </div>
                                    </div>
                                )}

                            {kyc?.reviewNote && (
                                <ZawjanCallout
                                    tone="warning"
                                    title="Catatan Moderator"
                                    className="mt-4"
                                >
                                    {kyc.reviewNote}
                                </ZawjanCallout>
                            )}

                            {kyc && kyc.autoCheckNotes.length > 0 && (
                                <div className="mt-4 rounded-xl border border-border bg-muted p-4">
                                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                        Hasil Pemeriksaan Sistem
                                    </p>
                                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-foreground sm:text-sm">
                                        {kyc.autoCheckNotes.map((note, idx) => (
                                            <li key={idx}>{note}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {kyc &&
                                (kyc.ktpPreviewUrl || kyc.selfiePreviewUrl) && (
                                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {kyc.ktpPreviewUrl && (
                                            <div className="overflow-hidden rounded-xl border border-border bg-muted p-3">
                                                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                                                    Dokumen KTP Tersimpan
                                                    (Watermarked)
                                                </p>
                                                <img
                                                    src={kyc.ktpPreviewUrl}
                                                    alt="Pratinjau KTP terverifikasi"
                                                    className="h-40 w-full rounded-lg bg-card object-contain"
                                                />
                                            </div>
                                        )}
                                        {kyc.selfiePreviewUrl && (
                                            <div className="overflow-hidden rounded-xl border border-border bg-muted p-3">
                                                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                                                    Swafoto Tersimpan
                                                    (Watermarked)
                                                </p>
                                                <img
                                                    src={kyc.selfiePreviewUrl}
                                                    alt="Pratinjau selfie terverifikasi"
                                                    className="h-40 w-full rounded-lg bg-card object-contain"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                        </section>

                        {/* Capture & Submit Form (DocumentCapture pattern from zawjan-1) */}
                        {showUploadForm && (
                            <form
                                onSubmit={handleSubmit}
                                className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6"
                            >
                                <div>
                                    <h2 className="font-serif text-xl font-semibold text-heading">
                                        {kyc
                                            ? 'Perbaiki dan unggah ulang dokumen'
                                            : 'Unggah dokumen dan swafoto'}
                                    </h2>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Pastikan foto tajam, terang, dan seluruh
                                        informasi KTP terbaca jelas.
                                    </p>
                                </div>

                                {/* NIK */}
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="nik"
                                            className="block text-sm font-semibold text-foreground"
                                        >
                                            Nomor Induk Kependudukan (NIK 16
                                            Digit)
                                        </label>
                                        <span
                                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                nik.length === 16
                                                    ? 'bg-secondary text-primary'
                                                    : 'bg-muted text-muted-foreground ring-1 ring-border'
                                            }`}
                                        >
                                            {nik.length}/16 digit
                                        </span>
                                    </div>
                                    <input
                                        id="nik"
                                        name="nik"
                                        type="text"
                                        inputMode="numeric"
                                        value={nik}
                                        onChange={(e) =>
                                            handleNikChange(e.target.value)
                                        }
                                        placeholder="Contoh: 3201011505980001"
                                        required
                                        className="mt-2 h-11 w-full rounded-xl border border-input bg-muted px-4 text-sm font-medium tracking-wider text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:ring-[3px] focus:ring-ring/25 focus:outline-none"
                                    />
                                    {errors.nik && (
                                        <p className="mt-1.5 text-xs font-medium text-danger-foreground">
                                            {errors.nik}
                                        </p>
                                    )}
                                </div>

                                {/* Document Capture Cards */}
                                <div className="space-y-4">
                                    {/* KTP Card */}
                                    <section
                                        aria-labelledby="capture-ktp-label"
                                        className="rounded-2xl border border-border bg-muted/60 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3
                                                    id="capture-ktp-label"
                                                    className="flex items-center gap-2 font-semibold text-foreground"
                                                >
                                                    <IdCard className="h-4 w-4 text-primary" />
                                                    Dokumen identitas (KTP)
                                                </h3>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                                                    Foto seluruh kartu dengan
                                                    cahaya cukup, tanpa
                                                    pantulan. Min. 600×400px
                                                    (JPG, PNG, WEBP maks. 5 MB).
                                                </p>
                                            </div>
                                            {processingKind === 'ktp' ? (
                                                <span className="shrink-0 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:text-blue-200">
                                                    Memproses…
                                                </span>
                                            ) : ktpAsset ? (
                                                <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                                                    Terunggah
                                                </span>
                                            ) : null}
                                        </div>

                                        <input
                                            ref={ktpInputRef}
                                            id="ktp"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={(e) =>
                                                void handleFileSelect(
                                                    'ktp',
                                                    e.target.files?.[0],
                                                )
                                            }
                                            className="sr-only"
                                        />
                                        <input
                                            ref={ktpCameraRef}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            capture="environment"
                                            onChange={(e) =>
                                                void handleFileSelect(
                                                    'ktp',
                                                    e.target.files?.[0],
                                                )
                                            }
                                            className="sr-only"
                                        />

                                        {!ktpAsset ? (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        ktpInputRef.current?.click()
                                                    }
                                                    disabled={
                                                        processingKind === 'ktp'
                                                    }
                                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-heading disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <FileUp className="h-4 w-4 text-primary" />
                                                    Pilih berkas
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        ktpCameraRef.current?.click()
                                                    }
                                                    disabled={
                                                        processingKind === 'ktp'
                                                    }
                                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-heading disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <Camera className="h-4 w-4 text-primary" />
                                                    Gunakan kamera
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="mt-3 space-y-2.5">
                                                <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                                                    <img
                                                        src={
                                                            ktpAsset.previewUrl
                                                        }
                                                        alt="Pratinjau KTP ber-watermark"
                                                        className="h-14 w-20 shrink-0 rounded-md border border-border bg-muted object-contain"
                                                    />
                                                    <div className="min-w-0 flex-1 text-xs sm:text-sm">
                                                        <p className="truncate font-semibold text-foreground">
                                                            {rawKtpFile?.name ??
                                                                'Foto KTP'}
                                                        </p>
                                                        <p className="text-muted-foreground">
                                                            {ktpAsset.width}×
                                                            {ktpAsset.height}px
                                                            {rawKtpFile
                                                                ? ` · ${Math.max(1, Math.round(rawKtpFile.size / 1024))} KB`
                                                                : ''}
                                                        </p>
                                                        <span
                                                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                                ktpSharpEnough
                                                                    ? 'bg-secondary text-primary'
                                                                    : 'bg-warning text-warning-foreground'
                                                            }`}
                                                        >
                                                            Ketajaman:{' '}
                                                            {ktpAsset.blurScore}
                                                            /100
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Hapus Dokumen KTP"
                                                        onClick={() =>
                                                            clearAsset('ktp')
                                                        }
                                                        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger hover:text-danger-foreground"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Pratinjau ber-watermark hanya
                                                    tersimpan sementara di
                                                    perangkat ini dan dihapus
                                                    saat Anda keluar dari
                                                    halaman.
                                                </p>
                                            </div>
                                        )}

                                        {errors.ktp && (
                                            <p className="mt-2 text-xs font-medium text-danger-foreground">
                                                {errors.ktp}
                                            </p>
                                        )}
                                    </section>

                                    {/* Selfie Card */}
                                    <section
                                        aria-labelledby="capture-selfie-label"
                                        className="rounded-2xl border border-border bg-muted/60 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3
                                                    id="capture-selfie-label"
                                                    className="flex items-center gap-2 font-semibold text-foreground"
                                                >
                                                    <ScanFace className="h-4 w-4 text-primary" />
                                                    Swafoto dengan KTP
                                                </h3>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                                                    Wajah terlihat jelas tanpa
                                                    masker atau kacamata hitam,
                                                    pakaian sopan menutup aurat.
                                                    Min. 400×400px (JPG, PNG,
                                                    WEBP).
                                                </p>
                                            </div>
                                            {processingKind === 'selfie' ? (
                                                <span className="shrink-0 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:text-blue-200">
                                                    Memproses…
                                                </span>
                                            ) : selfieAsset ? (
                                                <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                                                    Terunggah
                                                </span>
                                            ) : null}
                                        </div>

                                        <input
                                            ref={selfieInputRef}
                                            id="selfie"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={(e) =>
                                                void handleFileSelect(
                                                    'selfie',
                                                    e.target.files?.[0],
                                                )
                                            }
                                            className="sr-only"
                                        />
                                        <input
                                            ref={selfieCameraRef}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            capture="user"
                                            onChange={(e) =>
                                                void handleFileSelect(
                                                    'selfie',
                                                    e.target.files?.[0],
                                                )
                                            }
                                            className="sr-only"
                                        />

                                        {!selfieAsset ? (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        selfieInputRef.current?.click()
                                                    }
                                                    disabled={
                                                        processingKind ===
                                                        'selfie'
                                                    }
                                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-heading disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <FileUp className="h-4 w-4 text-primary" />
                                                    Pilih berkas
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        selfieCameraRef.current?.click()
                                                    }
                                                    disabled={
                                                        processingKind ===
                                                        'selfie'
                                                    }
                                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-input bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-heading disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <Camera className="h-4 w-4 text-primary" />
                                                    Gunakan kamera
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="mt-3 space-y-2.5">
                                                <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                                                    <img
                                                        src={
                                                            selfieAsset.previewUrl
                                                        }
                                                        alt="Pratinjau swafoto ber-watermark"
                                                        className="h-14 w-14 shrink-0 rounded-md border border-border bg-muted object-cover"
                                                    />
                                                    <div className="min-w-0 flex-1 text-xs sm:text-sm">
                                                        <p className="truncate font-semibold text-foreground">
                                                            {rawSelfieFile?.name ??
                                                                'Swafoto KTP'}
                                                        </p>
                                                        <p className="text-muted-foreground">
                                                            {selfieAsset.width}×
                                                            {selfieAsset.height}
                                                            px
                                                            {rawSelfieFile
                                                                ? ` · ${Math.max(1, Math.round(rawSelfieFile.size / 1024))} KB`
                                                                : ''}
                                                        </p>
                                                        <span
                                                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                                selfieSharpEnough
                                                                    ? 'bg-secondary text-primary'
                                                                    : 'bg-warning text-warning-foreground'
                                                            }`}
                                                        >
                                                            Ketajaman:{' '}
                                                            {
                                                                selfieAsset.blurScore
                                                            }
                                                            /100
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Hapus Swafoto KTP"
                                                        onClick={() =>
                                                            clearAsset('selfie')
                                                        }
                                                        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger hover:text-danger-foreground"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Pratinjau ber-watermark hanya
                                                    tersimpan sementara di
                                                    perangkat ini dan dihapus
                                                    saat Anda keluar dari
                                                    halaman.
                                                </p>
                                            </div>
                                        )}

                                        {errors.selfie && (
                                            <p className="mt-2 text-xs font-medium text-danger-foreground">
                                                {errors.selfie}
                                            </p>
                                        )}
                                    </section>
                                </div>

                                {/* AI Pre-Screening Card */}
                                {rawKtpFile && rawSelfieFile && (
                                    <div
                                        aria-live="polite"
                                        className="rounded-2xl border border-primary/20 bg-secondary/45 p-5"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary ring-1 ring-ring/15">
                                                    <Sparkles className="h-4 w-4" />
                                                </div>
                                                <div>
                                                    <h3 className="text-sm font-bold text-heading">
                                                        Pra-Pemeriksaan AI
                                                        Perangkat
                                                    </h3>
                                                    <p className="text-xs text-muted-foreground">
                                                        Deteksi wajah,
                                                        biometrik, dan OCR e-KTP
                                                        dijalankan lokal sebelum
                                                        watermark.
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void runAiAnalysis(
                                                        rawKtpFile,
                                                        rawSelfieFile,
                                                        ktpAsset?.blurScore,
                                                        selfieAsset?.blurScore,
                                                    )
                                                }
                                                disabled={
                                                    aiStatus === 'running'
                                                }
                                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary/30 bg-card px-3.5 py-2 text-xs font-semibold text-primary transition hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
                                            >
                                                <RefreshCw
                                                    className={`h-3.5 w-3.5 ${
                                                        aiStatus === 'running'
                                                            ? 'animate-spin'
                                                            : ''
                                                    }`}
                                                />
                                                Analisis AI Ulang
                                            </button>
                                        </div>

                                        {aiStatus === 'running' && (
                                            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-primary/15 bg-card px-4 py-3 text-xs font-medium text-heading">
                                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                                <span>
                                                    {aiProgress?.message ??
                                                        'Menjalankan analisis AI di perangkat…'}
                                                </span>
                                            </div>
                                        )}

                                        {aiResult && aiStatus !== 'running' && (
                                            <div className="mt-4 space-y-3">
                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <div className="rounded-xl border border-border bg-card p-3">
                                                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                            <IdCard className="h-3.5 w-3.5 text-primary" />
                                                            Wajah di KTP
                                                        </span>
                                                        <div className="mt-1.5">
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                                    aiResult.ktpFaceDetected
                                                                        ? 'bg-secondary text-primary'
                                                                        : 'bg-warning text-warning-foreground'
                                                                }`}
                                                            >
                                                                {aiResult.ktpFaceDetected
                                                                    ? 'Terdeteksi'
                                                                    : 'Tidak Terdeteksi'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-border bg-card p-3">
                                                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                            <ScanFace className="h-3.5 w-3.5 text-primary" />
                                                            Swafoto &amp; KTP
                                                        </span>
                                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                                    aiResult.selfieFaceDetected
                                                                        ? 'bg-secondary text-primary'
                                                                        : 'bg-warning text-warning-foreground'
                                                                }`}
                                                            >
                                                                {aiResult.selfieFaceDetected
                                                                    ? 'Wajah Terdeteksi'
                                                                    : 'Wajah Belum Terdeteksi'}
                                                            </span>
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                                    aiResult.selfieKtpDetected
                                                                        ? 'bg-secondary text-primary'
                                                                        : 'bg-warning text-warning-foreground'
                                                                }`}
                                                            >
                                                                {aiResult.selfieKtpDetected
                                                                    ? 'KTP Terdeteksi'
                                                                    : 'KTP Belum Terdeteksi'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-border bg-card p-3">
                                                        <span className="block text-[11px] font-medium text-muted-foreground">
                                                            Kemiripan Wajah KTP
                                                            vs Swafoto
                                                        </span>
                                                        <div className="mt-1 flex items-baseline gap-2">
                                                            <span
                                                                className={`text-lg font-bold ${
                                                                    aiResult.faceMatchScore !==
                                                                        null &&
                                                                    aiResult.faceMatchScore >=
                                                                        FACE_MATCH_PASS_THRESHOLD
                                                                        ? 'text-primary'
                                                                        : 'text-warning-foreground'
                                                                }`}
                                                            >
                                                                {aiResult.faceMatchScore !==
                                                                null
                                                                    ? `${aiResult.faceMatchScore}%`
                                                                    : '—'}
                                                            </span>
                                                            {aiResult.livenessScore !==
                                                                null && (
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    Liveness:{' '}
                                                                    {
                                                                        aiResult.livenessScore
                                                                    }
                                                                    %
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-border bg-card p-3">
                                                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                            <FileSearch className="h-3.5 w-3.5 text-primary" />
                                                            Skor OCR e-KTP &amp;
                                                            NIK
                                                        </span>
                                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                                            <span className="text-lg font-bold text-heading">
                                                                {aiResult.ocrScore !==
                                                                null
                                                                    ? `${aiResult.ocrScore}%`
                                                                    : '—'}
                                                            </span>
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                                    aiResult.ocrNikMatched
                                                                        ? 'bg-secondary text-primary'
                                                                        : 'bg-warning text-warning-foreground'
                                                                }`}
                                                            >
                                                                {aiResult.ocrNikMatched
                                                                    ? 'NIK Cocok'
                                                                    : 'NIK Belum Cocok'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {(aiResult.extractedData.name ||
                                                    aiResult.extractedData
                                                        .birth ||
                                                    aiResult.extractedData
                                                        .marital ||
                                                    aiResult.extractedData
                                                        .nik) && (
                                                    <div className="rounded-xl border border-border bg-card p-3.5">
                                                        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                                            Data Terbaca OCR
                                                            e-KTP
                                                        </p>
                                                        <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                                                            <div>
                                                                <dt className="text-muted-foreground">
                                                                    Nama Terbaca
                                                                </dt>
                                                                <dd className="font-semibold text-foreground">
                                                                    {aiResult
                                                                        .extractedData
                                                                        .name ??
                                                                        '—'}
                                                                </dd>
                                                            </div>
                                                            <div>
                                                                <dt className="text-muted-foreground">
                                                                    NIK Terbaca
                                                                </dt>
                                                                <dd className="font-semibold tracking-wide text-foreground">
                                                                    {aiResult
                                                                        .extractedData
                                                                        .nik ??
                                                                        '—'}
                                                                </dd>
                                                            </div>
                                                            <div>
                                                                <dt className="text-muted-foreground">
                                                                    Tempat / Tgl
                                                                    Lahir
                                                                </dt>
                                                                <dd className="font-semibold text-foreground">
                                                                    {aiResult
                                                                        .extractedData
                                                                        .birth ??
                                                                        '—'}
                                                                </dd>
                                                            </div>
                                                            <div>
                                                                <dt className="text-muted-foreground">
                                                                    Status
                                                                    Perkawinan
                                                                </dt>
                                                                <dd className="font-semibold text-foreground">
                                                                    {aiResult
                                                                        .extractedData
                                                                        .marital ??
                                                                        '—'}
                                                                </dd>
                                                            </div>
                                                        </dl>
                                                    </div>
                                                )}

                                                {aiResult.warnings.length >
                                                    0 && (
                                                    <ZawjanCallout
                                                        tone="warning"
                                                        title="Catatan Pra-Pemeriksaan AI:"
                                                    >
                                                        <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                                            {aiResult.warnings.map(
                                                                (
                                                                    warning,
                                                                    idx,
                                                                ) => (
                                                                    <li
                                                                        key={
                                                                            idx
                                                                        }
                                                                    >
                                                                        {
                                                                            warning
                                                                        }
                                                                    </li>
                                                                ),
                                                            )}
                                                        </ul>
                                                    </ZawjanCallout>
                                                )}

                                                {aiResult.engineStatus ===
                                                    'unavailable' ||
                                                !aiResult.ktpFaceDetected ||
                                                !aiResult.selfieFaceDetected ||
                                                !aiResult.selfieKtpDetected ||
                                                aiResult.faceMatchScore ===
                                                    null ||
                                                aiResult.faceMatchScore <
                                                    FACE_MATCH_PASS_THRESHOLD ||
                                                !aiResult.ocrNikMatched ||
                                                !aiResult.ktpLooksAuthentic ||
                                                aiResult.warnings.length > 0 ? (
                                                    <ZawjanCallout tone="warning">
                                                        Sebagian pemeriksaan AI
                                                        belum terpenuhi atau
                                                        mesin AI tidak tersedia.
                                                        Pengajuan tetap dapat
                                                        dikirim dan akan
                                                        diteruskan ke{' '}
                                                        <strong className="font-semibold">
                                                            Tinjauan Manual
                                                            Moderator EAAA
                                                        </strong>
                                                        .
                                                    </ZawjanCallout>
                                                ) : (
                                                    <ZawjanCallout tone="success">
                                                        Deteksi wajah,
                                                        kecocokan biometrik, dan
                                                        pembacaan OCR e-KTP
                                                        memenuhi ambang awal.
                                                        Silakan kirim berkas
                                                        untuk diperiksa sistem.
                                                    </ZawjanCallout>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="flex flex-col items-stretch justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
                                    <p className="text-xs text-muted-foreground">
                                        Dokumen tidak pernah ditampilkan di
                                        profil Anda atau di Jelajahi.
                                    </p>
                                    <Button
                                        size="touch"
                                        type="submit"
                                        disabled={
                                            submitting ||
                                            processingKind !== null ||
                                            !ktpAsset ||
                                            !selfieAsset
                                        }
                                        className="px-6 py-2.5 font-semibold whitespace-normal sm:shrink-0"
                                    >
                                        <ShieldCheck className="h-4 w-4" />
                                        {submitting
                                            ? 'Mengirim…'
                                            : 'Kirim untuk diperiksa'}
                                    </Button>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Sticky Privacy Notice Sidebar (matching FocusedLayout aside in zawjan-1) */}
                    <div className="space-y-4 lg:sticky lg:top-24">
                        <ZawjanPrivacyNotice title="Data identitas Anda">
                            <p>
                                Verifikasi identitas tidak membuktikan status
                                perkawinan, hubungan dengan pendamping, atau
                                niat seseorang.
                            </p>
                            <ul className="mt-3 space-y-2 border-t border-primary/15 pt-3 text-xs">
                                <li className="flex gap-2">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span>
                                        Memastikan Anda orang yang sama dengan
                                        dokumen identitas dan memenuhi batas
                                        usia {minimumAge}+ tahun.
                                    </span>
                                </li>
                                <li className="flex gap-2">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span>
                                        Bila pemeriksaan otomatis belum yakin,
                                        moderator berwenang meninjau secara
                                        manual.
                                    </span>
                                </li>
                                <li className="flex gap-2">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span>
                                        Dokumen tersimpan privat dan tidak pernah
                                        dibagikan ke katalog atau kandidat.
                                    </span>
                                </li>
                            </ul>
                        </ZawjanPrivacyNotice>
                    </div>
                </div>
            </div>
        </>
    );
}
