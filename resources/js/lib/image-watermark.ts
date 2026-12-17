export interface WatermarkedImageResult {
    file: File;
    blurScore: number;
    width: number;
    height: number;
    previewUrl: string;
}

function formatJakartaDate(date: Date): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';

    return `${year}-${month}-${day}`;
}

function computeLaplacianSharpnessScore(img: HTMLImageElement): number {
    const natWidth = img.naturalWidth;
    const natHeight = img.naturalHeight;

    if (natWidth < 3 || natHeight < 3) {
        return 0;
    }

    const maxSampleWidth = 320;
    const sampleWidth = Math.min(natWidth, maxSampleWidth);
    const sampleHeight = Math.max(
        3,
        Math.round((natHeight / natWidth) * sampleWidth),
    );

    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sampleWidth;
    sampleCanvas.height = sampleHeight;

    const sampleCtx = sampleCanvas.getContext('2d');
    if (!sampleCtx) {
        return 75;
    }

    sampleCtx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
    const { data } = sampleCtx.getImageData(0, 0, sampleWidth, sampleHeight);

    const gray = new Float32Array(sampleWidth * sampleHeight);
    for (let i = 0, px = 0; i < data.length; i += 4, px++) {
        gray[px] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }

    let sum = 0;
    let sumSq = 0;
    let count = 0;

    for (let y = 1; y < sampleHeight - 1; y++) {
        const rowOffset = y * sampleWidth;
        for (let x = 1; x < sampleWidth - 1; x++) {
            const idx = rowOffset + x;
            const lap =
                gray[idx - sampleWidth] +
                gray[idx + sampleWidth] +
                gray[idx - 1] +
                gray[idx + 1] -
                4 * gray[idx];
            sum += lap;
            sumSq += lap * lap;
            count++;
        }
    }

    if (count === 0) {
        return 0;
    }

    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    const normalized = 100 * (1 - Math.exp(-variance / 250));

    return Math.round(Math.min(100, Math.max(0, normalized)) * 10) / 10;
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () =>
            reject(new Error('Gagal membaca berkas gambar untuk pratinjau.'));
        img.src = url;
    });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(
                        new Error(
                            'Gagal memproses gambar dengan watermark.',
                        ),
                    );
                    return;
                }
                resolve(blob);
            },
            'image/jpeg',
            0.92,
        );
    });
}

/**
 * Computes a Laplacian variance sharpness score (0–100) and stamps a
 * semi-transparent diagonal verification watermark before upload.
 */
export async function prepareWatermarkedImage(
    file: File,
    userId: number,
): Promise<WatermarkedImageResult> {
    const sourceUrl = URL.createObjectURL(file);

    try {
        const img = await loadImage(sourceUrl);
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        const blurScore = computeLaplacianSharpnessScore(img);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Konteks kanvas tidak tersedia di peramban ini.');
        }

        ctx.drawImage(img, 0, 0, width, height);

        const dateLabel = formatJakartaDate(new Date());
        const watermarkText = `KHUSUS VERIFIKASI ZAWJAN • ${dateLabel} • USER #${userId}`;

        const fontSize = Math.max(14, Math.round(Math.min(width, height) * 0.032));
        ctx.save();
        ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const textWidth = ctx.measureText(watermarkText).width;
        const stepX = Math.max(textWidth + 80, width * 0.65);
        const stepY = Math.max(fontSize * 4.5, height * 0.28);

        ctx.translate(width / 2, height / 2);
        ctx.rotate(-Math.PI / 6);

        const diagonalSpan = Math.hypot(width, height);
        for (let y = -diagonalSpan; y <= diagonalSpan; y += stepY) {
            for (let x = -diagonalSpan; x <= diagonalSpan; x += stepX) {
                ctx.lineWidth = Math.max(2, fontSize * 0.08);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
                ctx.strokeText(watermarkText, x, y);

                ctx.fillStyle = 'rgba(18, 91, 68, 0.28)';
                ctx.fillText(watermarkText, x, y);
            }
        }

        ctx.restore();

        const blob = await canvasToBlob(canvas);
        const baseName = file.name.replace(/\.[^/.]+$/, '') || 'dokumen';
        const watermarkedFile = new File([blob], `${baseName}-watermarked.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
        });

        return {
            file: watermarkedFile,
            blurScore,
            width,
            height,
            previewUrl: URL.createObjectURL(watermarkedFile),
        };
    } finally {
        URL.revokeObjectURL(sourceUrl);
    }
}
