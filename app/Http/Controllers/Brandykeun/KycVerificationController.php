<?php

namespace App\Http\Controllers\Brandykeun;

use App\Events\AdminModerationAlert;
use App\Http\Controllers\Controller;
use App\Models\KycVerification;
use App\Models\User;
use App\Services\Brandykeun\KycEvaluatorService;
use App\Services\Brandykeun\KycWatermarkService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Handles participant KYC submission, hybrid auto-evaluation, and dual-guard
 * private document streaming.
 */
class KycVerificationController extends Controller
{
    public function __construct(
        private readonly KycEvaluatorService $evaluator,
        private readonly KycWatermarkService $watermark,
    ) {}

    public function show(Request $request): Response|RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if ($this->usesTestIdentity($user)) {
            return to_route('profile.edit');
        }

        $kyc = KycVerification::query()
            ->where('user_id', $user->id)
            ->whereNull('test_gender')
            ->latest('id')
            ->first();

        return Inertia::render('kyc/verification', [
            'kyc' => $kyc ? [
                'id' => $kyc->id,
                'status' => $kyc->status,
                'verificationMethod' => $kyc->verification_method,
                'ocrScore' => $kyc->ocr_score,
                'livenessScore' => $kyc->liveness_score,
                'faceMatchScore' => $kyc->face_match_score,
                'blurScoreKtp' => $kyc->blur_score_ktp,
                'blurScoreSelfie' => $kyc->blur_score_selfie,
                'autoCheckNotes' => $kyc->auto_check_notes ?? [],
                'ocrExtractedData' => $kyc->ocr_extracted_data,
                'reviewNote' => $kyc->review_note,
                'watermarkedAt' => $kyc->watermarked_at?->toIso8601String(),
                'submittedAt' => $kyc->created_at?->locale('id')->translatedFormat('d F Y, H:i'),
                'ktpPreviewUrl' => $kyc->ktp_url && Storage::disk('local')->exists($kyc->ktp_url)
                    ? route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'ktp'])
                    : null,
                'selfiePreviewUrl' => $kyc->selfie_photo_url && Storage::disk('local')->exists($kyc->selfie_photo_url)
                    ? route('brandykeun.kyc.document', ['kyc' => $kyc->id, 'type' => 'selfie'])
                    : null,
            ] : null,
            'minimumAge' => $this->evaluator->minimumAgeFor($user),
            'isVerified' => (bool) $user->is_verified,
        ]);
    }

    private function usesTestIdentity(User $user): bool
    {
        return config('team_testing.synthetic_identity')
            && $user->kycVerifications()->whereNotNull('test_gender')->exists()
            && ! $user->kycVerifications()->whereNull('test_gender')->exists();
    }

    public function store(Request $request): RedirectResponse
    {
        abort_if($this->usesTestIdentity($request->user()), 403);

        $validated = $request->validate([
            'nik' => ['required', 'digits:16'],
            'ktp' => ['required', 'image', 'max:5120'],
            'selfie' => ['required', 'image', 'max:5120'],
            'client_blur_ktp' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'client_blur_selfie' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'client_watermarked' => ['nullable', 'boolean'],
            'ai_ktp_face_detected' => ['nullable', 'boolean'],
            'ai_selfie_face_detected' => ['nullable', 'boolean'],
            'ai_face_match_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'ai_liveness_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'ai_ocr_score' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'ai_ocr_nik_matched' => ['nullable', 'boolean'],
            'ai_ktp_authentic' => ['nullable', 'boolean'],
            'ai_selfie_ktp_detected' => ['nullable', 'boolean'],
            'ai_ocr_name' => ['nullable', 'string', 'max:120'],
            'ai_ocr_birth' => ['nullable', 'string', 'max:120'],
            'ai_ocr_marital' => ['nullable', 'string', 'max:60'],
            'ai_ocr_gender' => ['nullable', 'string', 'max:30'],
            'ai_ocr_nik' => ['nullable', 'string', 'max:32'],
            'ai_warnings' => ['nullable', 'array'],
            'ai_warnings.*' => ['string', 'max:255'],
        ], [
            'nik.required' => 'NIK wajib diisi.',
            'nik.digits' => 'NIK harus terdiri dari 16 digit angka.',
            'ktp.required' => 'Foto KTP wajib diunggah.',
            'ktp.image' => 'Berkas KTP harus berupa gambar yang valid.',
            'ktp.max' => 'Ukuran berkas KTP maksimal 5 MB.',
            'selfie.required' => 'Foto selfie dengan KTP wajib diunggah.',
            'selfie.image' => 'Berkas selfie harus berupa gambar yang valid.',
            'selfie.max' => 'Ukuran berkas selfie maksimal 5 MB.',
        ]);

        /** @var User $user */
        $user = $request->user();

        $ktpResult = $this->watermark->processAndStore(
            $request->file('ktp'),
            $user->id,
            'ktp',
            isset($validated['client_blur_ktp']) ? (float) $validated['client_blur_ktp'] : null,
        );

        $selfieResult = $this->watermark->processAndStore(
            $request->file('selfie'),
            $user->id,
            'selfie',
            isset($validated['client_blur_selfie']) ? (float) $validated['client_blur_selfie'] : null,
        );

        $selfieKtpDetected = $this->validatedNullableBool($request, $validated, 'ai_selfie_ktp_detected');

        $evaluation = $this->evaluator->evaluate($user, $validated['nik'], [
            'ktp_width' => $ktpResult['width'],
            'ktp_height' => $ktpResult['height'],
            'selfie_width' => $selfieResult['width'],
            'selfie_height' => $selfieResult['height'],
            'blur_score_ktp' => $ktpResult['blur_score'],
            'blur_score_selfie' => $selfieResult['blur_score'],
            'ai_ktp_face_detected' => $this->validatedNullableBool($request, $validated, 'ai_ktp_face_detected'),
            'ai_selfie_face_detected' => $this->validatedNullableBool($request, $validated, 'ai_selfie_face_detected'),
            'ai_face_match_score' => isset($validated['ai_face_match_score']) ? (float) $validated['ai_face_match_score'] : null,
            'ai_liveness_score' => isset($validated['ai_liveness_score']) ? (float) $validated['ai_liveness_score'] : null,
            'ai_ocr_score' => isset($validated['ai_ocr_score']) ? (float) $validated['ai_ocr_score'] : null,
            'ai_ocr_nik_matched' => $this->validatedNullableBool($request, $validated, 'ai_ocr_nik_matched'),
            'ai_ktp_authentic' => $this->validatedNullableBool($request, $validated, 'ai_ktp_authentic'),
            'ai_selfie_ktp_detected' => $selfieKtpDetected,
            'ai_warnings' => $validated['ai_warnings'] ?? [],
        ]);

        // Clear nik_hash on prior submissions from this user so legitimate re-uploads do not violate the unique index.
        KycVerification::query()
            ->where('user_id', $user->id)
            ->whereNull('test_gender')
            ->whereNotNull('nik_hash')
            ->update(['nik_hash' => null]);

        // Supersede only earlier pending document submissions.
        KycVerification::query()
            ->where('user_id', $user->id)
            ->whereNull('test_gender')
            ->where('status', 'pending')
            ->update([
                'status' => 'reupload',
                'is_priority' => false,
                'review_note' => 'Digantikan oleh pengajuan verifikasi terbaru.',
            ]);

        $nikHashToStore = $evaluation['nik_hash'];
        if ($evaluation['status'] === 'rejected' && KycVerification::query()->where('nik_hash', $nikHashToStore)->exists()) {
            $nikHashToStore = null;
        }

        $isWatermarked = (bool) ($validated['client_watermarked'] ?? false) || extension_loaded('gd');

        $ocrNikMatched = $this->validatedNullableBool($request, $validated, 'ai_ocr_nik_matched');
        $extractedOcrData = [
            'nik' => $this->sanitizeOptionalOcrField($validated['ai_ocr_nik'] ?? null),
            'name' => $this->sanitizeOptionalOcrField($validated['ai_ocr_name'] ?? null),
            'birth' => $this->sanitizeOptionalOcrField($validated['ai_ocr_birth'] ?? null),
            'marital' => $this->sanitizeOptionalOcrField($validated['ai_ocr_marital'] ?? null),
            'gender' => $this->sanitizeOptionalOcrField($validated['ai_ocr_gender'] ?? null),
            'nik_matched' => $ocrNikMatched ?? false,
            'selfie_ktp_detected' => $selfieKtpDetected,
        ];

        KycVerification::create([
            'user_id' => $user->id,
            'NIK' => $validated['nik'],
            'ktp_url' => $ktpResult['path'],
            'selfie_photo_url' => $selfieResult['path'],
            'status' => $evaluation['status'],
            'is_priority' => $evaluation['is_priority'],
            'ocr_score' => $evaluation['ocr_score'],
            'liveness_score' => $evaluation['liveness_score'],
            'face_match_score' => $evaluation['face_match_score'],
            'checklist' => $evaluation['checklist'],
            'nik_hash' => $nikHashToStore,
            'verification_method' => $evaluation['verification_method'],
            'blur_score_ktp' => $ktpResult['blur_score'],
            'blur_score_selfie' => $selfieResult['blur_score'],
            'auto_check_notes' => $evaluation['notes'],
            'ocr_extracted_data' => $extractedOcrData,
            'watermarked_at' => $isWatermarked ? now() : null,
            'reviewed_at' => $evaluation['status'] === 'approved' ? now() : null,
        ]);

        $user->update(['is_verified' => $evaluation['status'] === 'approved']);

        if ($evaluation['status'] === 'pending') {
            rescue(
                fn () => broadcast(new AdminModerationAlert(
                    type: 'kyc',
                    title: 'Pengajuan KYC Baru',
                    body: "{$user->name} menunggu verifikasi identitas.",
                    url: route('admin.kyc', [], false),
                )),
                report: false,
            );
        }

        $message = match ($evaluation['status']) {
            'approved' => 'Verifikasi identitas otomatis berhasil. Akun Anda kini terverifikasi.',
            'pending' => 'Dokumen berhasil diunggah dan diteruskan ke antrean tinjauan moderator.',
            default => $evaluation['notes'][0] ?? 'Pengajuan verifikasi identitas ditolak.',
        };

        $toastType = match ($evaluation['status']) {
            'approved' => 'success',
            'pending' => 'info',
            default => 'error',
        };

        Inertia::flash('toast', ['type' => $toastType, 'message' => $message]);

        return back()->with('status', $message);
    }

    public function document(KycVerification $kyc, string $type): StreamedResponse
    {
        abort_if($kyc->test_gender !== null, 404);

        /** @var User|null $webUser */
        $webUser = Auth::guard('web')->user();

        /** @var User|null $adminUser */
        $adminUser = Auth::guard('admin')->user();

        $isOwner = $webUser !== null && $webUser->id === $kyc->user_id;
        $isAuthorizedModerator = $adminUser !== null
            && $adminUser->isModerator()
            && ! $adminUser->isSanctioned()
            && $adminUser->hasAdminPermission('kyc_view');

        if (! $isOwner && ! $isAuthorizedModerator) {
            abort(403);
        }

        $path = match ($type) {
            'ktp' => $kyc->ktp_url,
            'selfie' => $kyc->selfie_photo_url,
            default => abort(404),
        };

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        if (! $path || ! $disk->exists($path)) {
            abort(404);
        }

        $mimeType = $disk->mimeType($path) ?: 'application/octet-stream';

        $response = $disk->response($path, basename($path), [
            'Content-Type' => $mimeType,
        ]);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function validatedNullableBool(Request $request, array $validated, string $key): ?bool
    {
        if (! array_key_exists($key, $validated) || $validated[$key] === null) {
            return null;
        }

        return $request->boolean($key);
    }

    private function sanitizeOptionalOcrField(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $clean = trim(strip_tags($value));

        return $clean === '' ? null : $clean;
    }
}