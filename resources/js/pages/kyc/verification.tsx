import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    FileSearch,
    IdCard,
    Loader2,
    Lock,
    RefreshCw,
    ScanFace,
    ShieldCheck,
    Sparkles,
    Upload,
    XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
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
        description: string;
        badgeClass: string;
        cardClass: string;
        icon: typeof ShieldCheck;
    }
> = {
    unverified: {
        label: 'Belum verifikasi',
        description:
            'Unggah KTP asli dan swafoto bersama KTP untuk mengaktifkan lencana Terverifikasi Zawjan.',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        cardClass: 'border-slate-200 bg-white',
        icon: ShieldCheck,
    },
    pending: {
        label: 'Menunggu tinjauan moderator',
        description:
            'Berkas Anda sedang diperiksa oleh tim moderator syar’i kami. Hasil akan diperbarui otomatis setelah ditinjau.',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        cardClass: 'border-amber-200 bg-amber-50/40',
        icon: Clock,
    },
    approved: {
        label: 'Terverifikasi',
        description:
            'Identitas Anda telah terverifikasi. Lencana Terverifikasi aktif di profil Anda.',
        badgeClass: 'bg-[#EAF1EC] text-[#125B44] border-[#125B44]/25',
        cardClass: 'border-[#125B44]/25 bg-[#EAF1EC]/50',
        icon: CheckCircle2,
    },
    reupload: {
        label: 'Perlu unggah ulang',
        description:
            'Moderator meminta Anda mengunggah ulang dokumen dengan pencahayaan lebih jelas dan sesuai panduan.',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        cardClass: 'border-amber-200 bg-amber-50/40',
        icon: AlertTriangle,
    },
    rejected: {
        label: 'Ditolak',
        description:
            'Pengajuan verifikasi tidak memenuhi syarat. Periksa catatan di bawah sebelum mengajukan ulang.',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
        cardClass: 'border-rose-200 bg-rose-50/40',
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
    const selfieInputRef = useRef<HTMLInputElement | null>(null);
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
                setRawKtpFile(null);
                setRawSelfieFile(null);
                setKtpAsset(null);
                setSelfieAsset(null);
                setAiResult(null);
                setAiStatus('idle');
                setAiProgress(null);
                if (ktpInputRef.current) ktpInputRef.current.value = '';
                if (selfieInputRef.current) selfieInputRef.current.value = '';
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
            <Head title="Verifikasi Identitas (KYC)" />

            <div className="mx-auto max-w-4xl space-y-6 text-[#1E322B]">
                {/* Header */}
                <div className="rounded-2xl border border-[#125B44]/15 bg-white p-6 shadow-xs sm:p-8">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#EAF1EC] px-3 py-1 text-xs font-semibold text-[#125B44]">
                        <Lock className="h-3.5 w-3.5" />
                        Perlindungan Privasi &amp; Watermark Otomatis
                    </div>
                    <h1 className="mt-3 font-serif text-2xl font-bold text-[#1E322B] sm:text-3xl">
                        Verifikasi Identitas (KYC)
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        Untuk menjaga amanah dan keamanan komunitas ta’aruf
                        Zawjan, seluruh anggota wajib terverifikasi identitasnya
                        (usia minimal{' '}
                        <strong className="font-semibold text-[#1E322B]">
                            {minimumAge} tahun
                        </strong>
                        ). Foto yang Anda pilih otomatis diberi watermark
                        diagonal{' '}
                        <span className="font-medium text-[#125B44]">
                            KHUSUS VERIFIKASI ZAWJAN
                        </span>{' '}
                        di perangkat Anda sebelum diunggah ke penyimpanan
                        privat.
                    </p>
                </div>

                {/* Current Status Card */}
                <section
                    aria-label="Status verifikasi saat ini"
                    className={`rounded-2xl border p-6 shadow-xs ${meta.cardClass}`}
                >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-black/5">
                                <StatusIcon className="h-6 w-6 text-[#125B44]" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-base font-bold text-[#1E322B]">
                                        Status Verifikasi
                                    </h2>
                                    <span
                                        className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                                    >
                                        {meta.label}
                                    </span>
                                    {kyc?.verificationMethod && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                                            <Sparkles className="h-3 w-3 text-[#125B44]" />
                                            {kyc.verificationMethod === 'auto'
                                                ? 'Verifikasi Otomatis'
                                                : 'Tinjauan Manual Moderator'}
                                        </span>
                                    )}
                                </div>
                                <p className="mt-1.5 text-sm text-slate-600">
                                    {meta.description}
                                </p>
                                {kyc?.submittedAt && (
                                    <p className="mt-1 text-xs text-slate-500">
                                        Diajukan pada {kyc.submittedAt} WIB
                                        {kyc.watermarkedAt
                                            ? ' • Terproteksi Watermark'
                                            : ''}
                                    </p>
                                )}
                            </div>
                        </div>

                        {kyc &&
                            (kyc.ocrScore !== null ||
                                kyc.livenessScore !== null ||
                                kyc.faceMatchScore !== null) && (
                                <div className="flex flex-wrap gap-3">
                                    {kyc.ocrScore !== null && (
                                        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-slate-500">
                                                Skor KTP
                                            </span>
                                            <span className="text-base font-bold text-[#125B44]">
                                                {kyc.ocrScore}%
                                            </span>
                                        </div>
                                    )}
                                    {kyc.livenessScore !== null && (
                                        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-slate-500">
                                                Skor Selfie
                                            </span>
                                            <span className="text-base font-bold text-[#125B44]">
                                                {kyc.livenessScore}%
                                            </span>
                                        </div>
                                    )}
                                    {kyc.faceMatchScore !== null && (
                                        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-center">
                                            <span className="block text-[11px] font-medium text-slate-500">
                                                Skor Kemiripan Wajah
                                            </span>
                                            <span className="text-base font-bold text-[#125B44]">
                                                {kyc.faceMatchScore}%
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}
                    </div>

                    {kyc?.reviewNote && (
                        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                Catatan Moderator
                            </p>
                            <p className="mt-1 text-sm text-[#1E322B]">
                                {kyc.reviewNote}
                            </p>
                        </div>
                    )}

                    {kyc && kyc.autoCheckNotes.length > 0 && (
                        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                Hasil Pemeriksaan Sistem
                            </p>
                            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
                                {kyc.autoCheckNotes.map((note, idx) => (
                                    <li key={idx}>{note}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {kyc && (kyc.ktpPreviewUrl || kyc.selfiePreviewUrl) && (
                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {kyc.ktpPreviewUrl && (
                                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                                    <p className="mb-2 text-xs font-semibold text-slate-600">
                                        Dokumen KTP Tersimpan (Watermarked)
                                    </p>
                                    <img
                                        src={kyc.ktpPreviewUrl}
                                        alt="Pratinjau KTP terverifikasi"
                                        className="h-40 w-full rounded-lg bg-slate-50 object-contain"
                                    />
                                </div>
                            )}
                            {kyc.selfiePreviewUrl && (
                                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                                    <p className="mb-2 text-xs font-semibold text-slate-600">
                                        Swafoto KTP Tersimpan (Watermarked)
                                    </p>
                                    <img
                                        src={kyc.selfiePreviewUrl}
                                        alt="Pratinjau selfie terverifikasi"
                                        className="h-40 w-full rounded-lg bg-slate-50 object-contain"
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* Submission Form */}
                {showUploadForm && (
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
                    >
                        <div>
                            <h2 className="text-lg font-bold text-[#1E322B]">
                                {kyc
                                    ? 'Ajukan Ulang Berkas Verifikasi'
                                    : 'Formulir Pengajuan Verifikasi'}
                            </h2>
                            <p className="mt-1 text-sm text-slate-600">
                                Pastikan foto tajam, terang, dan seluruh
                                informasi KTP terbaca jelas.
                            </p>
                        </div>

                        {/* NIK */}
                        <div>
                            <div className="flex items-center justify-between gap-2">
                                <label
                                    htmlFor="nik"
                                    className="block text-sm font-semibold text-[#1E322B]"
                                >
                                    Nomor Induk Kependudukan (NIK 16 Digit)
                                </label>
                                <span
                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                        nik.length === 16
                                            ? 'bg-[#EAF1EC] text-[#125B44]'
                                            : 'bg-slate-100 text-slate-600'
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
                                className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-[#F8F9F5] px-4 text-sm font-medium tracking-wider text-[#1E322B] placeholder:text-slate-400 focus:border-[#125B44] focus:bg-white focus:ring-4 focus:ring-[#EAF1EC] focus:outline-none"
                            />
                            {errors.nik && (
                                <p className="mt-1.5 text-xs font-medium text-rose-600">
                                    {errors.nik}
                                </p>
                            )}
                        </div>

                        {/* File Inputs */}
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            {/* KTP */}
                            <div className="flex flex-col rounded-xl border border-slate-200 bg-[#F8F9F5]/60 p-4">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-2 text-sm font-semibold text-[#1E322B]">
                                        <IdCard className="h-4 w-4 text-[#125B44]" />
                                        Foto KTP Asli
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        Min. 600×400px
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    Gunakan foto KTP asli tanpa crop, tanpa
                                    pantulan cahaya.
                                </p>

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

                                <button
                                    type="button"
                                    onClick={() => ktpInputRef.current?.click()}
                                    disabled={processingKind === 'ktp'}
                                    className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#125B44]/40 bg-white px-4 py-3 text-xs font-semibold text-[#125B44] transition hover:bg-[#EAF1EC]/50 disabled:cursor-wait disabled:opacity-60"
                                >
                                    <Upload className="h-4 w-4" />
                                    {processingKind === 'ktp'
                                        ? 'Memproses watermark…'
                                        : ktpAsset
                                          ? 'Ganti Foto KTP'
                                          : 'Pilih Foto KTP'}
                                </button>

                                {ktpAsset && (
                                    <div className="mt-3 space-y-2">
                                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                            <img
                                                src={ktpAsset.previewUrl}
                                                alt="Pratinjau KTP ber-watermark"
                                                className="h-44 w-full object-contain"
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="text-slate-600">
                                                {ktpAsset.width}×
                                                {ktpAsset.height}px
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                                    ktpSharpEnough
                                                        ? 'bg-[#EAF1EC] text-[#125B44]'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                Ketajaman: {ktpAsset.blurScore}
                                                /100
                                            </span>
                                        </div>
                                        {!ktpSharpEnough && (
                                            <p className="text-[11px] text-amber-700">
                                                Ketajaman atau resolusi di bawah
                                                ambang otomatis — pengajuan akan
                                                ditinjau moderator.
                                            </p>
                                        )}
                                    </div>
                                )}

                                {errors.ktp && (
                                    <p className="mt-2 text-xs font-medium text-rose-600">
                                        {errors.ktp}
                                    </p>
                                )}
                            </div>

                            {/* Selfie */}
                            <div className="flex flex-col rounded-xl border border-slate-200 bg-[#F8F9F5]/60 p-4">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-2 text-sm font-semibold text-[#1E322B]">
                                        <ScanFace className="h-4 w-4 text-[#125B44]" />
                                        Swafoto dengan KTP
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        Min. 400×400px
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    Pegang KTP sejajar dada, pakaian syar’i
                                    menutup aurat, wajah terlihat jelas.
                                </p>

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

                                <button
                                    type="button"
                                    onClick={() =>
                                        selfieInputRef.current?.click()
                                    }
                                    disabled={processingKind === 'selfie'}
                                    className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#125B44]/40 bg-white px-4 py-3 text-xs font-semibold text-[#125B44] transition hover:bg-[#EAF1EC]/50 disabled:cursor-wait disabled:opacity-60"
                                >
                                    <Upload className="h-4 w-4" />
                                    {processingKind === 'selfie'
                                        ? 'Memproses watermark…'
                                        : selfieAsset
                                          ? 'Ganti Foto Selfie'
                                          : 'Pilih Foto Selfie'}
                                </button>

                                {selfieAsset && (
                                    <div className="mt-3 space-y-2">
                                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                                            <img
                                                src={selfieAsset.previewUrl}
                                                alt="Pratinjau selfie ber-watermark"
                                                className="h-44 w-full object-contain"
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="text-slate-600">
                                                {selfieAsset.width}×
                                                {selfieAsset.height}px
                                            </span>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                                    selfieSharpEnough
                                                        ? 'bg-[#EAF1EC] text-[#125B44]'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                Ketajaman:{' '}
                                                {selfieAsset.blurScore}/100
                                            </span>
                                        </div>
                                        {!selfieSharpEnough && (
                                            <p className="text-[11px] text-amber-700">
                                                Ketajaman atau resolusi di bawah
                                                ambang otomatis — pengajuan akan
                                                ditinjau moderator.
                                            </p>
                                        )}
                                    </div>
                                )}

                                {errors.selfie && (
                                    <p className="mt-2 text-xs font-medium text-rose-600">
                                        {errors.selfie}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* AI Pre-Screening Card */}
                        {rawKtpFile && rawSelfieFile && (
                            <div
                                aria-live="polite"
                                className="rounded-2xl border border-[#125B44]/20 bg-[#F8F9F5] p-5"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF1EC] text-[#125B44]">
                                            <Sparkles className="h-4.5 w-4.5" />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-bold text-[#1E322B]">
                                                Pra-Pemeriksaan AI Perangkat
                                            </h3>
                                            <p className="text-xs text-slate-600">
                                                Deteksi wajah, biometrik, dan
                                                OCR e-KTP dijalankan lokal pada
                                                foto asli sebelum watermark.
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
                                        disabled={aiStatus === 'running'}
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#125B44]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#125B44] transition hover:bg-[#EAF1EC]/70 disabled:cursor-wait disabled:opacity-60"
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
                                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#125B44]/15 bg-white px-4 py-3 text-xs font-medium text-[#1E322B]">
                                        <Loader2 className="h-4 w-4 animate-spin text-[#125B44]" />
                                        <span>
                                            {aiProgress?.message ??
                                                'Menjalankan analisis AI di perangkat…'}
                                        </span>
                                    </div>
                                )}

                                {aiResult && aiStatus !== 'running' && (
                                    <div className="mt-4 space-y-3">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                            {/* KTP Face */}
                                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                                                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                                                    <IdCard className="h-3.5 w-3.5 text-[#125B44]" />
                                                    Wajah di KTP
                                                </span>
                                                <div className="mt-1.5">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                            aiResult.ktpFaceDetected
                                                                ? 'bg-[#EAF1EC] text-[#125B44]'
                                                                : 'bg-amber-100 text-amber-800'
                                                        }`}
                                                    >
                                                        {aiResult.ktpFaceDetected
                                                            ? 'Terdeteksi'
                                                            : 'Tidak Terdeteksi'}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Selfie Face */}
                                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                                                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                                                    <ScanFace className="h-3.5 w-3.5 text-[#125B44]" />
                                                    Wajah di Swafoto
                                                </span>
                                                <div className="mt-1.5">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                            aiResult.selfieFaceDetected
                                                                ? 'bg-[#EAF1EC] text-[#125B44]'
                                                                : 'bg-amber-100 text-amber-800'
                                                        }`}
                                                    >
                                                        {aiResult.selfieFaceDetected
                                                            ? 'Terdeteksi'
                                                            : 'Tidak Terdeteksi'}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Face Match Score */}
                                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                    Kemiripan Wajah KTP vs Swafoto
                                                </span>
                                                <div className="mt-1 flex items-baseline gap-2">
                                                    <span
                                                        className={`text-lg font-bold ${
                                                            aiResult.faceMatchScore !==
                                                                null &&
                                                            aiResult.faceMatchScore >=
                                                                FACE_MATCH_PASS_THRESHOLD
                                                                ? 'text-[#125B44]'
                                                                : 'text-amber-700'
                                                        }`}
                                                    >
                                                        {aiResult.faceMatchScore !==
                                                        null
                                                            ? `${aiResult.faceMatchScore}%`
                                                            : '—'}
                                                    </span>
                                                    {aiResult.livenessScore !==
                                                        null && (
                                                        <span className="text-[11px] text-slate-500">
                                                            Liveness:{' '}
                                                            {
                                                                aiResult.livenessScore
                                                            }
                                                            %
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* OCR & NIK Match */}
                                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                                                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                                                    <FileSearch className="h-3.5 w-3.5 text-[#125B44]" />
                                                    Skor OCR e-KTP &amp; NIK
                                                </span>
                                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                                    <span className="text-lg font-bold text-[#125B44]">
                                                        {aiResult.ocrScore !==
                                                        null
                                                            ? `${aiResult.ocrScore}%`
                                                            : '—'}
                                                    </span>
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                            aiResult.ocrNikMatched
                                                                ? 'bg-[#EAF1EC] text-[#125B44]'
                                                                : 'bg-amber-100 text-amber-800'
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
                                            aiResult.extractedData.birth ||
                                            aiResult.extractedData.marital ||
                                            aiResult.extractedData.nik) && (
                                            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                                                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                                    Data Terbaca OCR e-KTP
                                                </p>
                                                <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                                                    <div>
                                                        <dt className="text-slate-500">
                                                            Nama Terbaca
                                                        </dt>
                                                        <dd className="font-semibold text-[#1E322B]">
                                                            {aiResult
                                                                .extractedData
                                                                .name ?? '—'}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-slate-500">
                                                            NIK Terbaca
                                                        </dt>
                                                        <dd className="font-semibold tracking-wide text-[#1E322B]">
                                                            {aiResult
                                                                .extractedData
                                                                .nik ?? '—'}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-slate-500">
                                                            Tempat / Tgl Lahir
                                                        </dt>
                                                        <dd className="font-semibold text-[#1E322B]">
                                                            {aiResult
                                                                .extractedData
                                                                .birth ?? '—'}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-slate-500">
                                                            Status Perkawinan
                                                        </dt>
                                                        <dd className="font-semibold text-[#1E322B]">
                                                            {aiResult
                                                                .extractedData
                                                                .marital ?? '—'}
                                                        </dd>
                                                    </div>
                                                </dl>
                                            </div>
                                        )}

                                        {aiResult.warnings.length > 0 && (
                                            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900">
                                                <p className="font-semibold">
                                                    Catatan Pra-Pemeriksaan AI:
                                                </p>
                                                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                                    {aiResult.warnings.map(
                                                        (warning, idx) => (
                                                            <li key={idx}>
                                                                {warning}
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            </div>
                                        )}

                                        {aiResult.engineStatus ===
                                            'unavailable' ||
                                        !aiResult.ktpFaceDetected ||
                                        !aiResult.selfieFaceDetected ||
                                        aiResult.faceMatchScore === null ||
                                        aiResult.faceMatchScore <
                                            FACE_MATCH_PASS_THRESHOLD ||
                                        !aiResult.ocrNikMatched ||
                                        !aiResult.ktpLooksAuthentic ||
                                        aiResult.warnings.length > 0 ? (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-white p-3.5 text-xs text-slate-700">
                                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                                <p>
                                                    Sebagian pemeriksaan AI
                                                    belum terpenuhi atau mesin
                                                    AI tidak tersedia. Pengajuan
                                                    tetap dapat dikirim dan akan
                                                    diteruskan ke{' '}
                                                    <strong className="font-semibold text-[#1E322B]">
                                                        Tinjauan Manual Moderator
                                                        EAAA
                                                    </strong>{' '}
                                                    (tanpa persetujuan otomatis).
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-[#125B44]/25 bg-[#EAF1EC] p-3.5 text-xs text-[#125B44]">
                                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                                                <p>
                                                    Deteksi wajah, kecocokan
                                                    biometrik, dan pembacaan OCR
                                                    e-KTP memenuhi ambang awal.
                                                    Silakan kirim berkas untuk
                                                    diverifikasi sistem.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
                            <p className="text-xs text-slate-500">
                                Dokumen disimpan terenkripsi aksesnya dan hanya
                                dapat dilihat oleh Anda dan moderator berwenang.
                            </p>
                            <button
                                type="submit"
                                disabled={
                                    submitting ||
                                    processingKind !== null ||
                                    !ktpAsset ||
                                    !selfieAsset
                                }
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#125B44] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0e4835] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <ShieldCheck className="h-4 w-4" />
                                {submitting
                                    ? 'Mengirim Berkas…'
                                    : 'Kirim Berkas Verifikasi'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </>
    );
}
