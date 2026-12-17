export type KycAiEngineStatus = 'idle' | 'running' | 'completed' | 'unavailable';

export type KycAiProgressStage =
    | 'loading_models'
    | 'detecting_faces'
    | 'scanning_ocr'
    | 'matching_biometrics'
    | 'completed';

export interface KycAiProgress {
    stage: KycAiProgressStage;
    message: string;
}

export interface KycOcrExtractedData {
    nik: string | null;
    name: string | null;
    birth: string | null;
    marital: string | null;
    gender: string | null;
}

export interface KycAiAnalysisInput {
    ktpFile: File;
    selfieFile: File;
    nik: string;
    blurScoreKtp?: number;
    blurScoreSelfie?: number;
    onProgress?: (progress: KycAiProgress) => void;
}

export interface KycAiAnalysisResult {
    engineStatus: 'completed' | 'unavailable';
    ktpFaceDetected: boolean;
    selfieFaceDetected: boolean;
    selfieKtpDetected: boolean;
    faceMatchScore: number | null;
    faceDistance: number | null;
    livenessScore: number | null;
    ocrScore: number | null;
    ocrNikMatched: boolean;
    ktpLooksAuthentic: boolean;
    keywordHits: number;
    matchedKeywords: string[];
    ocrRawText: string;
    extractedData: KycOcrExtractedData;
    warnings: string[];
}

export interface KycNikRecheckOptions {
    ktpFaceDetected?: boolean;
    selfieFaceDetected?: boolean;
    selfieKtpDetected?: boolean;
    faceMatchScore?: number | null;
    blurScoreKtp?: number;
}

export interface KycNikRecheckResult {
    ocrNikMatched: boolean;
    ktpLooksAuthentic: boolean;
    ocrScore: number;
    extractedData: KycOcrExtractedData;
    warnings: string[];
}

export const FACE_MATCH_PASS_THRESHOLD = 65;

const FACE_API_MODEL_URI = '/models/face-api';
const MAX_ANALYSIS_DIMENSION = 1200;
const MIN_OCR_WIDTH = 1400;
const MAX_OCR_WIDTH = 2200;

export const E_KTP_KEYWORDS = [
    'PROVINSI',
    'KABUPATEN',
    'KOTA',
    'NIK',
    'NAMA',
    'LAHIR',
    'ALAMAT',
    'AGAMA',
    'STATUS',
    'PEKERJAAN',
    'BERLAKU',
] as const;

const KTP_LABEL_PREFIXES = [
    'PROVINSI',
    'KABUPATEN',
    'KOTA',
    'NIK',
    'NAMA',
    'TEMPAT',
    'TGL',
    'LAHIR',
    'JENIS',
    'KELAMIN',
    'GOL',
    'DARAH',
    'ALAMAT',
    'RT/RW',
    'RT',
    'RW',
    'KEL/DESA',
    'KEL',
    'DESA',
    'KECAMATAN',
    'AGAMA',
    'STATUS',
    'PERKAWINAN',
    'PEKERJAAN',
    'KEWARGANEGARAAN',
    'BERLAKU',
];

const EMPTY_EXTRACTED_DATA: KycOcrExtractedData = {
    nik: null,
    name: null,
    birth: null,
    marital: null,
    gender: null,
};

type FaceApiModule = typeof import('@vladmandic/face-api');

let faceModelsLoadPromise: Promise<void> | null = null;

async function ensureFaceModelsLoaded(): Promise<FaceApiModule> {
    const faceapi = await import('@vladmandic/face-api');

    if (!faceModelsLoadPromise) {
        faceModelsLoadPromise = Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(FACE_API_MODEL_URI),
            faceapi.nets.faceLandmark68TinyNet.loadFromUri(FACE_API_MODEL_URI),
            faceapi.nets.faceRecognitionNet.loadFromUri(FACE_API_MODEL_URI),
        ])
            .then(() => undefined)
            .catch((error: unknown) => {
                faceModelsLoadPromise = null;
                throw error;
            });
    }

    await faceModelsLoadPromise;
    return faceapi;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () =>
            reject(new Error('Gagal membaca berkas gambar untuk analisis AI.'));
        img.src = url;
    });
}

async function fileToResizedCanvas(
    file: File,
    maxDimension = MAX_ANALYSIS_DIMENSION,
): Promise<HTMLCanvasElement> {
    const objectUrl = URL.createObjectURL(file);

    try {
        const img = await loadImageElement(objectUrl);
        const naturalWidth = img.naturalWidth || img.width;
        const naturalHeight = img.naturalHeight || img.height;

        if (naturalWidth <= 0 || naturalHeight <= 0) {
            throw new Error('Dimensi gambar tidak valid untuk analisis AI.');
        }

        const scale = Math.min(
            1,
            maxDimension / Math.max(naturalWidth, naturalHeight),
        );
        const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
        const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Konteks kanvas 2D tidak tersedia di peramban.');
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        return canvas;
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

/**
 * Preprocess e-KTP image for Tesseract OCR:
 * - Upscale to 1400..2200px wide for crisp OCR-A characters.
 * - Weight the Red channel (0.65 R + 0.25 G + 0.10 B) to suppress cyan e-KTP background.
 * - Stretch 2nd..98th percentile contrast with a mild gamma boost.
 */
function createEnhancedKtpOcrCanvas(
    sourceCanvas: HTMLCanvasElement,
): HTMLCanvasElement {
    const srcWidth = sourceCanvas.width;
    const targetWidth = Math.min(
        MAX_OCR_WIDTH,
        Math.max(MIN_OCR_WIDTH, srcWidth),
    );
    const scale = targetWidth / Math.max(1, srcWidth);
    const targetHeight = Math.max(1, Math.round(sourceCanvas.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
        return sourceCanvas;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imageData.data;
    const pixelCount = targetWidth * targetHeight;
    const gray = new Uint8Array(pixelCount);
    const histogram = new Uint32Array(256);

    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
        const lum = Math.min(
            255,
            Math.max(
                0,
                Math.round(
                    0.65 * data[i] + 0.25 * data[i + 1] + 0.1 * data[i + 2],
                ),
            ),
        );
        gray[p] = lum;
        histogram[lum] += 1;
    }

    const lowTarget = Math.floor(pixelCount * 0.02);
    const highTarget = Math.ceil(pixelCount * 0.98);
    let cumulative = 0;
    let pLow = 0;
    let pHigh = 255;

    for (let bin = 0; bin < 256; bin += 1) {
        cumulative += histogram[bin];
        if (cumulative >= lowTarget) {
            pLow = bin;
            break;
        }
    }

    cumulative = 0;
    for (let bin = 0; bin < 256; bin += 1) {
        cumulative += histogram[bin];
        if (cumulative >= highTarget) {
            pHigh = bin;
            break;
        }
    }

    const range = Math.max(1, pHigh - pLow);

    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
        const norm = Math.min(1, Math.max(0, (gray[p] - pLow) / range));
        const boosted = Math.round(Math.pow(norm, 1.15) * 255);
        data[i] = boosted;
        data[i + 1] = boosted;
        data[i + 2] = boosted;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
}

/**
 * Crop upper-left/middle biodata band containing NIK (x: 0..0.72w, y: 0.10h..0.42h),
 * upscale 1.5x, and apply Otsu binarization to isolate OCR-A NIK digits.
 */
function createNikBandCanvas(
    enhancedCanvas: HTMLCanvasElement,
): HTMLCanvasElement {
    const sx = 0;
    const sy = Math.round(enhancedCanvas.height * 0.1);
    const sw = Math.max(1, Math.round(enhancedCanvas.width * 0.72));
    const sh = Math.max(1, Math.round(enhancedCanvas.height * 0.32));

    const dw = Math.max(1, Math.round(sw * 1.5));
    const dh = Math.max(1, Math.round(sh * 1.5));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
        return enhancedCanvas;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(enhancedCanvas, sx, sy, sw, sh, 0, 0, dw, dh);

    const imageData = ctx.getImageData(0, 0, dw, dh);
    const data = imageData.data;
    const pixelCount = dw * dh;
    const histogram = new Uint32Array(256);

    for (let i = 0; i < data.length; i += 4) {
        histogram[data[i]] += 1;
    }

    // Otsu threshold
    let sumAll = 0;
    for (let t = 0; t < 256; t += 1) {
        sumAll += t * histogram[t];
    }

    let sumBg = 0;
    let weightBg = 0;
    let maxVariance = -1;
    let threshold = 128;

    for (let t = 0; t < 256; t += 1) {
        weightBg += histogram[t];
        if (weightBg === 0) continue;
        const weightFg = pixelCount - weightBg;
        if (weightFg === 0) break;

        sumBg += t * histogram[t];
        const meanBg = sumBg / weightBg;
        const meanFg = (sumAll - sumBg) / weightFg;
        const variance = weightBg * weightFg * (meanBg - meanFg) ** 2;

        if (variance > maxVariance) {
            maxVariance = variance;
            threshold = t;
        }
    }

    for (let i = 0; i < data.length; i += 4) {
        const bw = data[i] <= threshold ? 0 : 255;
        data[i] = bw;
        data[i + 1] = bw;
        data[i + 2] = bw;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
}

function pickLargestFace<
    T extends { detection: { box: { width: number; height: number } } },
>(faces: T[]): T | null {
    if (faces.length === 0) {
        return null;
    }

    return faces.reduce((best, current) => {
        const bestArea = best.detection.box.width * best.detection.box.height;
        const currentArea =
            current.detection.box.width * current.detection.box.height;
        return currentArea > bestArea ? current : best;
    });
}

function normalizeDigitConfusions(value: string): string {
    return value
        .toUpperCase()
        .replace(/[ODQC]/g, '0')
        .replace(/[IL|!J]/g, '1')
        .replace(/Z/g, '2')
        .replace(/A/g, '4')
        .replace(/S/g, '5')
        .replace(/G/g, '6')
        .replace(/[T?]/g, '7')
        .replace(/B/g, '8')
        .replace(/\D/g, '');
}

function levenshteinDistance(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;

    let prev = new Array<number>(n + 1);
    let curr = new Array<number>(n + 1);

    for (let j = 0; j <= n; j += 1) {
        prev[j] = j;
    }

    for (let i = 1; i <= m; i += 1) {
        curr[0] = i;
        for (let j = 1; j <= n; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(
                curr[j - 1] + 1,
                prev[j] + 1,
                prev[j - 1] + cost,
            );
        }
        [prev, curr] = [curr, prev];
    }

    return prev[n];
}

function collectNikCandidates(upperText: string): string[] {
    const candidates: string[] = [];

    const digitLikeSequences =
        upperText.match(
            /[0-9OIL|!JZASGT?BDQC][0-9OIL|!JZASGT?BDQC\s.\-:]{11,}[0-9OIL|!JZASGT?BDQC]/g,
        ) ?? [];

    for (const sequence of digitLikeSequences) {
        const normalized = normalizeDigitConfusions(sequence);
        if (normalized.length >= 15 && normalized.length <= 17) {
            candidates.push(normalized);
        } else if (normalized.length > 17) {
            for (let start = 0; start <= normalized.length - 16; start += 1) {
                candidates.push(normalized.slice(start, start + 16));
            }
        }
    }

    for (const line of upperText.split(/\r?\n/)) {
        const compact = line.replace(/[^A-Z0-9|!?]/g, '');
        if (compact.length < 12) continue;

        const rawDigitCount = (compact.match(/[0-9]/g) ?? []).length;
        if (rawDigitCount >= 8 || line.includes('NIK')) {
            const normalized = normalizeDigitConfusions(compact);
            if (normalized.length >= 15 && normalized.length <= 17) {
                candidates.push(normalized);
            } else if (normalized.length > 17) {
                for (
                    let start = 0;
                    start <= normalized.length - 16;
                    start += 1
                ) {
                    candidates.push(normalized.slice(start, start + 16));
                }
            }
        }
    }

    const rawAllDigits = upperText.replace(/\D/g, '');
    if (rawAllDigits.length >= 16) {
        for (let start = 0; start <= rawAllDigits.length - 16; start += 1) {
            candidates.push(rawAllDigits.slice(start, start + 16));
        }
    }

    return Array.from(new Set(candidates));
}

function doesNikMatchOcrText(upperText: string, nik: string): boolean {
    const cleanNik = nik.replace(/\D/g, '');
    if (cleanNik.length !== 16) {
        return false;
    }

    if (upperText.replace(/\D/g, '').includes(cleanNik)) {
        return true;
    }

    const candidates = collectNikCandidates(upperText);

    for (const candidate of candidates) {
        if (candidate.includes(cleanNik)) {
            return true;
        }
    }

    // Fuzzy OCR-A fallback: >= 14/16 digit alignment (handles 1-2 char OCR-A confusion)
    for (const candidate of candidates) {
        if (
            candidate.length >= 15 &&
            candidate.length <= 17 &&
            levenshteinDistance(candidate, cleanNik) <= 2
        ) {
            return true;
        }
    }

    return false;
}

function extractBestNikFromOcr(
    upperText: string,
    nik: string,
    ocrNikMatched: boolean,
): string | null {
    const cleanNik = nik.replace(/\D/g, '');
    if (ocrNikMatched && cleanNik.length === 16) {
        return cleanNik;
    }

    for (const line of upperText.split(/\r?\n/)) {
        if (!line.includes('NIK')) continue;
        const normalized = normalizeDigitConfusions(
            line.replace(/^.*?\bNIK\b/, ''),
        );
        const match16 = normalized.match(/\d{16}/);
        if (match16) {
            return match16[0];
        }
    }

    const candidates = collectNikCandidates(upperText);
    const exactLen = candidates.find((c) => c.length === 16);
    if (exactLen) {
        return exactLen;
    }

    return candidates[0] ?? null;
}

function looksLikeKtpLabel(text: string): boolean {
    const clean = text
        .toUpperCase()
        .replace(/[^A-Z0-9/\s]/g, ' ')
        .trim();
    if (!clean) return true;
    const firstWord = clean.split(/[\s:]+/)[0] ?? '';
    return KTP_LABEL_PREFIXES.includes(firstWord);
}

function cleanFieldValue(value: string): string {
    return value
        .replace(/^[:;=.\-_'"`\s]+/, '')
        .replace(/[:;=.\-_'"`\s]+$/, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

export function extractKtpFields(
    ocrRawText: string,
    nik: string,
    ocrNikMatched: boolean,
): KycOcrExtractedData {
    if (!ocrRawText.trim()) {
        return {
            ...EMPTY_EXTRACTED_DATA,
            nik:
                ocrNikMatched && nik.replace(/\D/g, '').length === 16
                    ? nik.replace(/\D/g, '')
                    : null,
        };
    }

    const upperText = ocrRawText.toUpperCase();
    const lines = upperText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

    // 1. Name
    let name: string | null = null;
    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const namaMatch = line.match(/\bNAMA\b\s*[:;=.\-]?\s*(.*)$/);
        if (!namaMatch) continue;

        let candidate = cleanFieldValue(namaMatch[1] ?? '');
        if (!candidate && i + 1 < lines.length) {
            const nextLine = cleanFieldValue(lines[i + 1]);
            if (nextLine && !looksLikeKtpLabel(nextLine)) {
                candidate = nextLine;
            }
        }

        // Clean noisy trailing digits or stray symbols from name
        candidate = candidate
            .replace(/[^A-Z\s.',-]/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();

        if (candidate.length >= 3 && !looksLikeKtpLabel(candidate)) {
            name = candidate;
            break;
        }
    }

    // 2. Birth place & date
    let birth: string | null = null;
    const birthDateRegex =
        /([A-Z][A-Z\s.'-]{1,25})[,.\s]+(\d{2})[-\/.](\d{2})[-\/.](\d{4})/;

    for (const line of lines) {
        if (!/\b(TEMPAT|LAHIR|TGL)\b/.test(line)) continue;
        const afterLabel = cleanFieldValue(
            line.replace(/^.*?(?:TEMPAT[^A-Z0-9]*TGL[^A-Z0-9]*LAHIR|TEMPAT\s*\/?\s*TGL\.?\s*LAHIR|LAHIR)\s*[:;=.\-]?\s*/, ''),
        );
        const dateMatch = afterLabel.match(birthDateRegex);
        if (dateMatch) {
            const place = cleanFieldValue(dateMatch[1]);
            birth = `${place}, ${dateMatch[2]}-${dateMatch[3]}-${dateMatch[4]}`;
            break;
        }
        if (afterLabel.length >= 5 && /\d{2}[-\/.]\d{2}[-\/.]\d{4}/.test(afterLabel)) {
            birth = afterLabel;
            break;
        }
    }

    if (!birth) {
        const globalBirth = upperText.match(birthDateRegex);
        if (globalBirth) {
            const candidatePlace = cleanFieldValue(globalBirth[1]);
            if (candidatePlace.length >= 3 && !looksLikeKtpLabel(candidatePlace)) {
                birth = `${candidatePlace}, ${globalBirth[2]}-${globalBirth[3]}-${globalBirth[4]}`;
            }
        }
    }

    // 3. Marital status (MUST check BELUM KAWIN before KAWIN)
    let marital: string | null = null;
    const maritalLines = lines.filter((line) =>
        /\b(PERKAWINAN|STATUS|KAWIN|CERAI)\b/.test(line),
    );
    const maritalSearchOrder = [...maritalLines, upperText];

    for (const chunk of maritalSearchOrder) {
        const compactChunk = chunk.replace(/\s+/g, ' ');
        if (/BELUM\s*KAW[IL1]N/.test(compactChunk)) {
            marital = 'BELUM KAWIN';
            break;
        }
        if (/CERAI\s*HIDUP/.test(compactChunk)) {
            marital = 'CERAI HIDUP';
            break;
        }
        if (/CERAI\s*MATI/.test(compactChunk)) {
            marital = 'CERAI MATI';
            break;
        }
        if (/\bKAW[IL1]N\b/.test(compactChunk)) {
            marital = 'KAWIN';
            break;
        }
    }

    // 4. Gender
    let gender: string | null = null;
    if (/LAKI\s*-?\s*LAKI/.test(upperText)) {
        gender = 'LAKI-LAKI';
    } else if (/\bPEREMPUAN\b/.test(upperText)) {
        gender = 'PEREMPUAN';
    }

    // 5. NIK
    const extractedNik = extractBestNikFromOcr(
        upperText,
        nik,
        ocrNikMatched,
    );

    return {
        nik: extractedNik,
        name,
        birth,
        marital,
        gender,
    };
}

function evaluateOcrMetrics(
    ocrRawText: string,
    nik: string,
    blurScoreKtp = 70,
): {
    matchedKeywords: string[];
    keywordHits: number;
    ocrNikMatched: boolean;
    ocrScore: number;
} {
    const upperText = ocrRawText.toUpperCase();
    const matchedKeywords = E_KTP_KEYWORDS.filter((keyword) =>
        upperText.includes(keyword),
    );
    const keywordHits = matchedKeywords.length;
    const ocrNikMatched = doesNikMatchOcrText(upperText, nik);

    const keywordPoints = Math.min(60, Math.round((keywordHits / 6) * 60));
    const nikPoints = ocrNikMatched ? 30 : 0;
    const sharpnessPoints = Math.round(
        Math.max(0, Math.min(100, blurScoreKtp)) * 0.1,
    );
    const ocrScore = Math.max(
        0,
        Math.min(100, keywordPoints + nikPoints + sharpnessPoints),
    );

    return {
        matchedKeywords,
        keywordHits,
        ocrNikMatched,
        ocrScore,
    };
}

function buildWarnings(params: {
    ktpFaceDetected: boolean;
    selfieFaceDetected: boolean;
    selfieKtpDetected: boolean;
    faceMatchScore: number | null;
    ocrNikMatched: boolean;
    ktpLooksAuthentic: boolean;
    nik: string;
    includeFaceChecks: boolean;
}): string[] {
    const warnings: string[] = [];
    const cleanNik = params.nik.replace(/\D/g, '');

    if (params.includeFaceChecks) {
        if (!params.ktpFaceDetected) {
            warnings.push('Wajah pada foto KTP tidak terdeteksi.');
        }

        if (!params.selfieFaceDetected) {
            warnings.push('Wajah pada swafoto bersama KTP tidak terdeteksi.');
        } else if (!params.selfieKtpDetected) {
            warnings.push(
                'Kartu e-KTP belum terdeteksi pada swafoto; pastikan Anda memegang KTP sejajar dada. Pengajuan akan diteruskan ke Tinjauan Manual Moderator EAAA.',
            );
        }

        if (
            params.faceMatchScore !== null &&
            params.faceMatchScore < FACE_MATCH_PASS_THRESHOLD
        ) {
            warnings.push(
                `Skor kemiripan wajah KTP & swafoto rendah (${params.faceMatchScore}% < ${FACE_MATCH_PASS_THRESHOLD}%).`,
            );
        }
    }

    if (!params.ocrNikMatched) {
        if (cleanNik.length !== 16) {
            warnings.push(
                'NIK 16 digit belum lengkap untuk dicocokkan dengan pindaian OCR KTP.',
            );
        } else {
            warnings.push(
                'Nomor NIK tidak cocok atau belum terbaca jelas oleh pemindai OCR KTP.',
            );
        }
    }

    if (!params.ktpLooksAuthentic) {
        warnings.push(
            'Struktur e-KTP belum terkonfirmasi otomatis; pengajuan akan diteruskan ke Tinjauan Manual Moderator EAAA.',
        );
    }

    return warnings;
}

/**
 * Pure helper to re-evaluate NIK matching, OCR score, KTP authenticity,
 * extracted e-KTP fields, and warnings whenever the user edits their NIK after OCR has already run.
 */
export function recheckNikAgainstOcr(
    ocrRawText: string,
    nik: string,
    options?: KycNikRecheckOptions,
): KycNikRecheckResult {
    const hasFaceContext =
        options?.ktpFaceDetected !== undefined ||
        options?.selfieFaceDetected !== undefined ||
        options?.selfieKtpDetected !== undefined ||
        options?.faceMatchScore !== undefined;

    const ktpFaceDetected = options?.ktpFaceDetected ?? true;
    const selfieFaceDetected = options?.selfieFaceDetected ?? true;
    const selfieKtpDetected = options?.selfieKtpDetected ?? true;
    const faceMatchScore = options?.faceMatchScore ?? null;
    const blurScoreKtp = options?.blurScoreKtp ?? 70;

    const { keywordHits, ocrNikMatched, ocrScore } = evaluateOcrMetrics(
        ocrRawText,
        nik,
        blurScoreKtp,
    );

    const ktpLooksAuthentic =
        ktpFaceDetected && (ocrNikMatched || keywordHits >= 2);

    const extractedData = extractKtpFields(ocrRawText, nik, ocrNikMatched);

    const warnings = buildWarnings({
        ktpFaceDetected,
        selfieFaceDetected,
        selfieKtpDetected,
        faceMatchScore,
        ocrNikMatched,
        ktpLooksAuthentic,
        nik,
        includeFaceChecks: hasFaceContext,
    });

    return {
        ocrNikMatched,
        ktpLooksAuthentic,
        ocrScore,
        extractedData,
        warnings,
    };
}

function cropCanvasRegion(
    sourceCanvas: HTMLCanvasElement,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw));
    canvas.height = Math.max(1, Math.round(sh));
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.drawImage(
            sourceCanvas,
            sx,
            sy,
            sw,
            sh,
            0,
            0,
            canvas.width,
            canvas.height,
        );
    }
    return canvas;
}

function detectLocalizedCyanCardInSelfie(
    selfieCanvas: HTMLCanvasElement,
    faceBox: { x: number; y: number; width: number; height: number } | null,
): boolean {
    const scale = Math.min(1, 320 / Math.max(1, selfieCanvas.width));
    const dw = Math.max(32, Math.round(selfieCanvas.width * scale));
    const dh = Math.max(32, Math.round(selfieCanvas.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
        return false;
    }

    ctx.drawImage(selfieCanvas, 0, 0, dw, dh);
    const data = ctx.getImageData(0, 0, dw, dh).data;

    const grid = 16;
    const cellW = dw / grid;
    const cellH = dh / grid;
    const topExcludeY = Math.round(dh * 0.12);
    const fx0 = faceBox ? faceBox.x * scale : -1;
    const fy0 = faceBox ? faceBox.y * scale : -1;
    const fx1 = faceBox ? (faceBox.x + faceBox.width) * scale : -1;
    const fy1 = faceBox ? (faceBox.y + faceBox.height) * scale : -1;

    const candidate = Array.from({ length: grid }, () =>
        new Array<boolean>(grid).fill(false),
    );

    for (let gy = 0; gy < grid; gy += 1) {
        const yStart = Math.floor(gy * cellH);
        const yEnd = Math.min(dh, Math.floor((gy + 1) * cellH));
        for (let gx = 0; gx < grid; gx += 1) {
            const xStart = Math.floor(gx * cellW);
            const xEnd = Math.min(dw, Math.floor((gx + 1) * cellW));

            let valid = 0;
            let cyan = 0;
            let dark = 0;

            for (let y = yStart; y < yEnd; y += 1) {
                if (y < topExcludeY) continue;
                for (let x = xStart; x < xEnd; x += 1) {
                    if (
                        faceBox &&
                        x >= fx0 &&
                        x <= fx1 &&
                        y >= fy0 &&
                        y <= fy1
                    ) {
                        continue;
                    }
                    const idx = (y * dw + x) * 4;
                    const r = data[idx];
                    const g = data[idx + 1];
                    const b = data[idx + 2];
                    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

                    valid += 1;
                    if (
                        b >= 130 &&
                        b - r >= 14 &&
                        g - r >= 4 &&
                        lum >= 110 &&
                        lum <= 245
                    ) {
                        cyan += 1;
                    } else if (lum < 110) {
                        dark += 1;
                    }
                }
            }

            if (valid >= 10 && cyan / valid >= 0.25 && dark / valid >= 0.05) {
                candidate[gy][gx] = true;
            }
        }
    }

    const visited = Array.from({ length: grid }, () =>
        new Array<boolean>(grid).fill(false),
    );
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];

    for (let sy = 0; sy < grid; sy += 1) {
        for (let sx = 0; sx < grid; sx += 1) {
            if (!candidate[sy][sx] || visited[sy][sx]) continue;
            const queue: Array<[number, number]> = [[sy, sx]];
            visited[sy][sx] = true;

            let count = 0;
            let minX = sx;
            let maxX = sx;
            let minY = sy;
            let maxY = sy;

            while (queue.length > 0) {
                const [cy, cx] = queue.shift()!;
                count += 1;
                minX = Math.min(minX, cx);
                maxX = Math.max(maxX, cx);
                minY = Math.min(minY, cy);
                maxY = Math.max(maxY, cy);

                for (const [dy, dx] of dirs) {
                    const ny = cy + dy;
                    const nx = cx + dx;
                    if (
                        ny >= 0 &&
                        ny < grid &&
                        nx >= 0 &&
                        nx < grid &&
                        candidate[ny][nx] &&
                        !visited[ny][nx]
                    ) {
                        visited[ny][nx] = true;
                        queue.push([ny, nx]);
                    }
                }
            }

            const ratio = count / (grid * grid);
            const widthPx = (maxX - minX + 1) * cellW;
            const heightPx = (maxY - minY + 1) * cellH;
            const aspect = widthPx / Math.max(1, heightPx);

            if (ratio >= 0.03 && ratio <= 0.28 && aspect >= 0.8 && aspect <= 2.6) {
                return true;
            }
        }
    }

    return false;
}

/**
 * Runs client-side face detection, biometric matching, liveness estimation,
 * and enhanced e-KTP OCR on the RAW unwatermarked files.
 */
export async function analyzeKycImages({
    ktpFile,
    selfieFile,
    nik,
    blurScoreKtp = 70,
    blurScoreSelfie = 70,
    onProgress,
}: KycAiAnalysisInput): Promise<KycAiAnalysisResult> {
    try {
        onProgress?.({
            stage: 'loading_models',
            message: 'Memuat model deteksi wajah…',
        });

        const [faceapi, ktpCanvas, selfieCanvas, ktpOcrSourceCanvas] =
            await Promise.all([
                ensureFaceModelsLoaded(),
                fileToResizedCanvas(ktpFile, MAX_ANALYSIS_DIMENSION),
                fileToResizedCanvas(selfieFile, MAX_ANALYSIS_DIMENSION),
                fileToResizedCanvas(ktpFile, MAX_OCR_WIDTH),
            ]);

        onProgress?.({
            stage: 'detecting_faces',
            message: 'Mendeteksi wajah pada KTP dan swafoto…',
        });

        const detectorOptions = new faceapi.TinyFaceDetectorOptions({
            inputSize: 416,
            scoreThreshold: 0.35,
        });

        const ktpFaces = await faceapi
            .detectAllFaces(ktpCanvas, detectorOptions)
            .withFaceLandmarks(true)
            .withFaceDescriptors();

        const selfieFaces = await faceapi
            .detectAllFaces(selfieCanvas, detectorOptions)
            .withFaceLandmarks(true)
            .withFaceDescriptors();

        const ktpBest = pickLargestFace(ktpFaces);
        const selfieBest = pickLargestFace(selfieFaces);

        const ktpFaceDetected = ktpBest !== null;
        const selfieFaceDetected = selfieBest !== null;

        // Signal A: Second smaller face on the held KTP card in selfie
        let signalAKtpFaceInSelfie = false;
        if (selfieBest) {
            const mainBox = selfieBest.detection.box;
            const mainArea = mainBox.width * mainBox.height;

            signalAKtpFaceInSelfie = selfieFaces.some((f) => {
                if (f === selfieBest) return false;
                const b = f.detection.box;
                return b.width * b.height <= mainArea * 0.55;
            });

            if (!signalAKtpFaceInSelfie) {
                const lowerSy = Math.max(
                    0,
                    Math.round(mainBox.y + mainBox.height * 0.65),
                );
                const lowerSh = selfieCanvas.height - lowerSy;
                if (lowerSh >= 80) {
                    const lowerCanvas = cropCanvasRegion(
                        selfieCanvas,
                        0,
                        lowerSy,
                        selfieCanvas.width,
                        lowerSh,
                    );
                    const lowerFaces = await faceapi.detectAllFaces(
                        lowerCanvas,
                        new faceapi.TinyFaceDetectorOptions({
                            inputSize: 320,
                            scoreThreshold: 0.22,
                        }),
                    );
                    if (lowerFaces.length > 0) {
                        signalAKtpFaceInSelfie = true;
                    }
                }
            }
        }

        // Signal B: Localized e-KTP cyan-blue card with dark-ink contrast in selfie
        const signalBCyanCardInSelfie = selfieBest
            ? detectLocalizedCyanCardInSelfie(
                  selfieCanvas,
                  selfieBest.detection.box,
              )
            : false;

        let selfieKtpDetected =
            signalAKtpFaceInSelfie || signalBCyanCardInSelfie;

        onProgress?.({
            stage: 'matching_biometrics',
            message: 'Membandingkan biometrik wajah…',
        });

        let faceDistance: number | null = null;
        let faceMatchScore: number | null = null;

        if (ktpBest && selfieBest) {
            faceDistance = faceapi.euclideanDistance(
                ktpBest.descriptor,
                selfieBest.descriptor,
            );
            faceMatchScore = Math.round(
                Math.max(
                    0,
                    Math.min(
                        100,
                        (1 - Math.max(0, faceDistance - 0.25) / 0.75) * 100,
                    ),
                ),
            );
        }

        const clampedSelfieSharpness = Math.max(
            0,
            Math.min(100, blurScoreSelfie),
        );
        const livenessScore = selfieBest
            ? Math.round(
                  Math.max(
                      0,
                      Math.min(
                          100,
                          Math.max(0, Math.min(1, selfieBest.detection.score)) *
                              100 *
                              0.6 +
                              clampedSelfieSharpness * 0.4,
                      ),
                  ),
              )
            : null;

        onProgress?.({
            stage: 'scanning_ocr',
            message: 'Memindai KTP & kartu pada swafoto (OCR)…',
        });

        let ocrRawText = '';
        let ocrUnavailable = false;
        try {
            const enhancedCanvas =
                createEnhancedKtpOcrCanvas(ktpOcrSourceCanvas);
            const nikBandCanvas = createNikBandCanvas(enhancedCanvas);

            const { createWorker } = await import('tesseract.js');
            const worker = await createWorker('eng');
            try {
                const mainResult = await worker.recognize(enhancedCanvas);
                const mainText = mainResult.data?.text ?? '';
                const textChunks: string[] = [mainText];

                if (!doesNikMatchOcrText(mainText.toUpperCase(), nik)) {
                    const bandResult = await worker.recognize(nikBandCanvas);
                    const bandText = bandResult.data?.text ?? '';
                    if (bandText.trim()) {
                        textChunks.push(bandText);
                    }
                }

                const combinedSoFar = textChunks.join('\n').toUpperCase();
                const interimHits = E_KTP_KEYWORDS.filter((kw) =>
                    combinedSoFar.includes(kw),
                ).length;

                if (interimHits < 2) {
                    const fallbackResult = await worker.recognize(ktpCanvas);
                    const fallbackText = fallbackResult.data?.text ?? '';
                    if (fallbackText.trim()) {
                        textChunks.push(fallbackText);
                    }
                }

                // Signal C: Reuse worker on lower chest region of selfie if A & B did not fire
                if (!selfieKtpDetected && selfieBest) {
                    const mainBox = selfieBest.detection.box;
                    const chestSy = Math.max(
                        0,
                        Math.round(mainBox.y + mainBox.height * 0.55),
                    );
                    const chestSh = selfieCanvas.height - chestSy;
                    if (chestSh >= 60) {
                        try {
                            const chestCrop = cropCanvasRegion(
                                selfieCanvas,
                                0,
                                chestSy,
                                selfieCanvas.width,
                                chestSh,
                            );
                            const chestEnhanced =
                                createEnhancedKtpOcrCanvas(chestCrop);
                            const chestResult =
                                await worker.recognize(chestEnhanced);
                            const chestUpper = (
                                chestResult.data?.text ?? ''
                            ).toUpperCase();
                            const chestCleanDigits = chestUpper.replace(
                                /\D/g,
                                '',
                            );
                            const cleanNik = nik.replace(/\D/g, '');
                            const hasKtpWord =
                                [...E_KTP_KEYWORDS, 'KTP'].some((kw) =>
                                    chestUpper.includes(kw),
                                ) ||
                                (cleanNik.length >= 8 &&
                                    chestCleanDigits.includes(
                                        cleanNik.slice(0, 8),
                                    ));
                            if (hasKtpWord) {
                                selfieKtpDetected = true;
                            }
                        } catch {
                            // Keep false gracefully
                        }
                    }
                }

                ocrRawText = textChunks.join('\n');
            } finally {
                await worker.terminate();
            }
        } catch {
            ocrUnavailable = true;
        }

        if (ocrUnavailable) {
            const warnings = [
                ...buildWarnings({
                    ktpFaceDetected,
                    selfieFaceDetected,
                    selfieKtpDetected,
                    faceMatchScore,
                    ocrNikMatched: true,
                    ktpLooksAuthentic: true,
                    nik,
                    includeFaceChecks: true,
                }),
                'Pemindai OCR KTP tidak dapat dijalankan di peramban ini; pengajuan akan diteruskan ke Tinjauan Manual Moderator EAAA.',
            ];

            onProgress?.({
                stage: 'completed',
                message: 'Analisis wajah selesai; pemindai OCR tidak tersedia.',
            });

            return {
                engineStatus: 'completed',
                ktpFaceDetected,
                selfieFaceDetected,
                selfieKtpDetected,
                faceMatchScore,
                faceDistance,
                livenessScore,
                ocrScore: null,
                ocrNikMatched: false,
                ktpLooksAuthentic: false,
                keywordHits: 0,
                matchedKeywords: [],
                ocrRawText: '',
                extractedData: { ...EMPTY_EXTRACTED_DATA },
                warnings,
            };
        }

        const { matchedKeywords, keywordHits, ocrNikMatched, ocrScore } =
            evaluateOcrMetrics(ocrRawText, nik, blurScoreKtp);

        const ktpLooksAuthentic =
            ktpFaceDetected && (ocrNikMatched || keywordHits >= 2);

        const extractedData = extractKtpFields(
            ocrRawText,
            nik,
            ocrNikMatched,
        );

        const warnings = buildWarnings({
            ktpFaceDetected,
            selfieFaceDetected,
            selfieKtpDetected,
            faceMatchScore,
            ocrNikMatched,
            ktpLooksAuthentic,
            nik,
            includeFaceChecks: true,
        });

        onProgress?.({
            stage: 'completed',
            message: 'Pemeriksaan AI perangkat selesai.',
        });

        return {
            engineStatus: 'completed',
            ktpFaceDetected,
            selfieFaceDetected,
            selfieKtpDetected,
            faceMatchScore,
            faceDistance,
            livenessScore,
            ocrScore,
            ocrNikMatched,
            ktpLooksAuthentic,
            keywordHits,
            matchedKeywords,
            ocrRawText,
            extractedData,
            warnings,
        };
    } catch {
        onProgress?.({
            stage: 'completed',
            message:
                'Mesin AI perangkat tidak tersedia; diteruskan ke Tinjauan Manual Moderator EAAA.',
        });

        return {
            engineStatus: 'unavailable',
            ktpFaceDetected: false,
            selfieFaceDetected: false,
            selfieKtpDetected: false,
            faceMatchScore: null,
            faceDistance: null,
            livenessScore: null,
            ocrScore: null,
            ocrNikMatched: false,
            ktpLooksAuthentic: false,
            keywordHits: 0,
            matchedKeywords: [],
            ocrRawText: '',
            extractedData: { ...EMPTY_EXTRACTED_DATA },
            warnings: [
                'Pemeriksaan AI di perangkat tidak tersedia pada peramban ini. Pengajuan akan diteruskan ke Tinjauan Manual Moderator EAAA.',
            ],
        };
    }
}
