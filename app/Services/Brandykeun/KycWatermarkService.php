<?php

namespace App\Services\Brandykeun;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Stores private KYC documents on the local disk and optionally applies
 * server-side GD watermarking and Laplacian blur scoring when ext-gd is available.
 */
class KycWatermarkService
{
    /**
     * @return array{path: string, width: int, height: int, blur_score: float}
     */
    public function processAndStore(
        UploadedFile $file,
        int $userId,
        string $kind,
        ?float $clientBlurScore = null,
    ): array {
        $safeKind = in_array($kind, ['ktp', 'selfie'], true) ? $kind : 'doc';
        $realPath = $file->getRealPath();

        $width = 0;
        $height = 0;
        $mime = (string) ($file->getMimeType() ?? 'image/jpeg');

        if (is_string($realPath) && is_file($realPath)) {
            $imageInfo = @getimagesize($realPath);
            if (is_array($imageInfo)) {
                $width = (int) ($imageInfo[0] ?? 0);
                $height = (int) ($imageInfo[1] ?? 0);
                $mime = (string) ($imageInfo['mime'] ?? $mime);
            }
        }

        $extension = $this->resolveExtension($file, $mime);
        $directory = "kyc/{$userId}";
        $filename = "{$safeKind}-".Str::uuid().".{$extension}";
        $path = "{$directory}/{$filename}";

        $blurScore = $clientBlurScore !== null
            ? $this->clampScore($clientBlurScore)
            : 75.0;

        if (extension_loaded('gd') && is_string($realPath) && is_file($realPath)) {
            $gdProcessed = $this->processWithGd($realPath, $mime, $userId, $clientBlurScore);
            if ($gdProcessed !== null) {
                Storage::disk('local')->put($path, $gdProcessed['bytes']);

                return [
                    'path' => $path,
                    'width' => $width > 0 ? $width : $gdProcessed['width'],
                    'height' => $height > 0 ? $height : $gdProcessed['height'],
                    'blur_score' => $gdProcessed['blur_score'],
                ];
            }
        }

        $storedPath = $file->storeAs($directory, $filename, 'local');

        return [
            'path' => is_string($storedPath) ? $storedPath : $path,
            'width' => $width,
            'height' => $height,
            'blur_score' => $blurScore,
        ];
    }

    private function resolveExtension(UploadedFile $file, string $mime): string
    {
        $guessed = $file->guessExtension();
        if (is_string($guessed) && $guessed !== '') {
            return $guessed;
        }

        return match ($mime) {
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };
    }

    private function clampScore(float $score): float
    {
        return round(max(0.0, min(100.0, $score)), 2);
    }

    /**
     * @return array{bytes: string, width: int, height: int, blur_score: float}|null
     */
    private function processWithGd(
        string $realPath,
        string $mime,
        int $userId,
        ?float $clientBlurScore,
    ): ?array {
        if (! extension_loaded('gd')) {
            return null;
        }

        $image = match ($mime) {
            'image/jpeg', 'image/jpg' => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($realPath) : false,
            'image/png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($realPath) : false,
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($realPath) : false,
            default => false,
        };

        if ($image === false) {
            return null;
        }

        $width = imagesx($image);
        $height = imagesy($image);
        $blurScore = $clientBlurScore !== null
            ? $this->clampScore($clientBlurScore)
            : $this->computeGdLaplacianScore($image, $width, $height);

        $watermarkText = sprintf(
            'KHUSUS VERIFIKASI ZAWJAN - %s - USER #%d',
            now('Asia/Jakarta')->format('Y-m-d'),
            $userId,
        );

        imagealphablending($image, true);
        $color = imagecolorallocatealpha($image, 18, 91, 68, 92);
        if ($color !== false) {
            $stepY = max(60, (int) ($height / 4));
            $stepX = max(180, (int) ($width / 2));
            for ($y = 20; $y < $height; $y += $stepY) {
                for ($x = 10; $x < $width; $x += $stepX) {
                    imagestring($image, 3, $x, $y, $watermarkText, $color);
                }
            }
        }

        ob_start();
        $encoded = match ($mime) {
            'image/png' => imagepng($image),
            'image/webp' => function_exists('imagewebp') ? imagewebp($image, null, 90) : imagejpeg($image, null, 90),
            default => imagejpeg($image, null, 90),
        };
        $bytes = ob_get_clean();
        imagedestroy($image);

        if (! $encoded || ! is_string($bytes)) {
            return null;
        }

        return [
            'bytes' => $bytes,
            'width' => $width,
            'height' => $height,
            'blur_score' => $blurScore,
        ];
    }

    private function computeGdLaplacianScore(\GdImage $image, int $width, int $height): float
    {
        if ($width < 3 || $height < 3) {
            return 0.0;
        }

        $sampleW = min($width, 160);
        $sampleH = max(3, (int) round(($height / $width) * $sampleW));
        $sample = imagecreatetruecolor($sampleW, $sampleH);
        if ($sample === false) {
            return 75.0;
        }

        imagecopyresampled($sample, $image, 0, 0, 0, 0, $sampleW, $sampleH, $width, $height);

        $gray = [];
        for ($y = 0; $y < $sampleH; $y++) {
            for ($x = 0; $x < $sampleW; $x++) {
                $rgb = imagecolorat($sample, $x, $y);
                $r = ($rgb >> 16) & 0xFF;
                $g = ($rgb >> 8) & 0xFF;
                $b = $rgb & 0xFF;
                $gray[$y][$x] = 0.299 * $r + 0.587 * $g + 0.114 * $b;
            }
        }

        imagedestroy($sample);

        $sum = 0.0;
        $sumSq = 0.0;
        $count = 0;

        for ($y = 1; $y < $sampleH - 1; $y++) {
            for ($x = 1; $x < $sampleW - 1; $x++) {
                $lap = $gray[$y - 1][$x] + $gray[$y + 1][$x] + $gray[$y][$x - 1] + $gray[$y][$x + 1] - 4 * $gray[$y][$x];
                $sum += $lap;
                $sumSq += $lap * $lap;
                $count++;
            }
        }

        if ($count === 0) {
            return 0.0;
        }

        $mean = $sum / $count;
        $variance = max(0.0, ($sumSq / $count) - ($mean * $mean));

        return $this->clampScore(100.0 * (1.0 - exp(-$variance / 250.0)));
    }
}
