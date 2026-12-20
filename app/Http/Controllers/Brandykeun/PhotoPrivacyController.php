<?php

namespace App\Http\Controllers\Brandykeun;

use App\Http\Controllers\Controller;
use App\Models\Interest;
use App\Models\PhotoAccessGrant;
use App\Models\UserPhoto;
use App\Services\Brandykeun\ActivePendampingResolver;
use App\Services\Brandykeun\PhotoGrantService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PhotoPrivacyController extends Controller
{
    public function __construct(
        private readonly PhotoGrantService $photoGrantService,
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();

        $activePhoto = UserPhoto::query()
            ->where('user_id', $user->id)
            ->whereNull('replaced_at')
            ->latest('id')
            ->first();

        $activeInterest = $this->photoGrantService->activeTaarufFor($user);
        $activePartner = null;

        if ($activeInterest) {
            $partner = (int) $activeInterest->sender_id === (int) $user->id
                ? $activeInterest->receiver
                : $activeInterest->sender;

            if ($partner) {
                $activePartner = [
                    'id' => $partner->id,
                    'name' => $partner->name,
                    'interestId' => $activeInterest->id,
                ];
            }
        }

        $outgoingGrants = PhotoAccessGrant::query()
            ->with('recipient:id,name')
            ->where('owner_id', $user->id)
            ->latest('id')
            ->get()
            ->map(fn (PhotoAccessGrant $grant) => [
                'id' => $grant->id,
                'photoId' => $grant->photo_id,
                'recipientId' => $grant->recipient_id,
                'recipientName' => $grant->recipient?->name ?? '-',
                'status' => $grant->status,
                'confirmedAt' => $grant->confirmed_at?->toIso8601String(),
                'revokedAt' => $grant->revoked_at?->toIso8601String(),
                'revokedReason' => $grant->revoked_reason,
                'createdAt' => $grant->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $receivedGrants = PhotoAccessGrant::query()
            ->with(['owner:id,name', 'photo'])
            ->where('recipient_id', $user->id)
            ->where('status', 'active')
            ->whereHas('photo', fn ($query) => $query->whereNull('replaced_at'))
            ->whereHas('interest', fn ($query) => $query->where('status', '!=', Interest::STATUS_BERHENTI))
            ->latest('id')
            ->get()
            ->filter(fn (PhotoAccessGrant $grant) => $grant->photo !== null
                && $this->photoGrantService->canViewPhoto($user, $grant->photo))
            ->map(fn (PhotoAccessGrant $grant) => [
                'id' => $grant->id,
                'ownerId' => $grant->owner_id,
                'ownerName' => $grant->owner?->name ?? '-',
                'viewUrl' => route('brandykeun.privacy.view', $grant->photo_id),
                'confirmedAt' => $grant->confirmed_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $wardIds = $this->pendampingResolver->wardUserIdsFor((int) $user->id);

        // CRITICAL: Pendamping receives only owner & recipient identity metadata — NEVER photo ID, URL, or preview.
        $pendampingPendingGrants = $wardIds === []
            ? []
            : PhotoAccessGrant::query()
                ->with(['owner:id,name', 'recipient:id,name', 'interest'])
                ->whereIn('owner_id', $wardIds)
                ->where('status', 'pending_pendamping')
                ->whereHas('photo', fn ($query) => $query->whereNull('replaced_at'))
                ->whereHas('interest', fn ($query) => $query->where('status', '!=', Interest::STATUS_BERHENTI))
                ->latest('id')
                ->get()
                ->filter(fn (PhotoAccessGrant $grant) => $this->photoGrantService->authorizesGrant($grant, $user->id))
                ->reject(fn (PhotoAccessGrant $grant) => $this->photoGrantService->isBlockedBetween(
                    (int) $grant->owner_id,
                    (int) $grant->recipient_id,
                ))
                ->map(fn (PhotoAccessGrant $grant) => [
                    'id' => $grant->id,
                    'ownerName' => $grant->owner?->name ?? '-',
                    'recipientName' => $grant->recipient?->name ?? '-',
                    'interestId' => $grant->interest_id,
                    'createdAt' => $grant->created_at?->toIso8601String(),
                ])
                ->values()
                ->all();

        return Inertia::render('privacy/photos', [
            'photo' => $activePhoto ? [
                'id' => $activePhoto->id,
                'mimeType' => $activePhoto->mime_type,
                'viewUrl' => route('brandykeun.privacy.view', $activePhoto),
                'createdAt' => $activePhoto->created_at?->toIso8601String(),
            ] : null,
            'activePartner' => $activePartner,
            'outgoingGrants' => $outgoingGrants,
            'receivedGrants' => $receivedGrants,
            'pendampingPendingGrants' => $pendampingPendingGrants,
            'hasVerifiedPendamping' => $activeInterest !== null && $this->photoGrantService->hasVerifiedPendamping($activeInterest, $user->id),
            'isPendamping' => $wardIds !== [],
            'isVerifiedPendamping' => (bool) $user->is_verified,
        ]);
    }

    public function upload(Request $request): RedirectResponse
    {
        $request->validate([
            'photo' => ['required', 'image', 'max:5120'],
        ], [
            'photo.required' => 'Silakan pilih file foto terlebih dahulu.',
            'photo.image' => 'File harus berupa gambar yang valid.',
            'photo.max' => 'Ukuran foto maksimal 5 MB.',
        ]);

        $user = $request->user();
        $file = $request->file('photo');
        $storagePath = $file->store("private-photos/{$user->id}", 'local');
        $mimeType = $file->getClientMimeType() ?: 'image/jpeg';

        DB::transaction(function () use ($user, $storagePath, $mimeType): void {
            $oldPhotos = UserPhoto::query()
                ->where('user_id', $user->id)
                ->whereNull('replaced_at')
                ->get();

            $now = now();

            foreach ($oldPhotos as $oldPhoto) {
                $this->photoGrantService->revokeForPhoto($oldPhoto, 'photo_replaced');
                $oldPhoto->update(['replaced_at' => $now]);
            }

            UserPhoto::create([
                'user_id' => $user->id,
                'storage_path' => $storagePath,
                'mime_type' => $mimeType,
                'is_primary' => true,
            ]);
        });

        return back()->with('success', 'Foto privat berhasil diunggah dan aman tersimpan.');
    }

    public function destroy(Request $request, UserPhoto $photo): RedirectResponse
    {
        abort_if((int) $photo->user_id !== (int) $request->user()->id, 403);

        $this->photoGrantService->revokeForPhoto($photo, 'photo_replaced');

        if ($photo->replaced_at === null) {
            $photo->update(['replaced_at' => now()]);
        }

        if ($photo->storage_path && Storage::disk('local')->exists($photo->storage_path)) {
            Storage::disk('local')->delete($photo->storage_path);
        }

        return back()->with('success', 'Foto privat dan seluruh izin aksesnya telah dihapus.');
    }

    public function grant(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'photo_id' => ['required', 'integer', 'exists:user_photos,id'],
            'interest_id' => ['required', 'integer', 'exists:interests,id'],
        ]);

        $photo = UserPhoto::findOrFail($validated['photo_id']);
        $interest = Interest::findOrFail($validated['interest_id']);

        $this->photoGrantService->requestGrant($request->user(), $photo, $interest);

        return back()->with('success', 'Permintaan izin foto dikirim dan menunggu konfirmasi pendamping.');
    }

    public function confirm(Request $request, PhotoAccessGrant $grant): RedirectResponse
    {
        $this->photoGrantService->confirmAsPendamping($request->user(), $grant);

        return back()->with('success', 'Izin akses foto telah dikonfirmasi tanpa membuka isi foto.');
    }

    public function revoke(Request $request, PhotoAccessGrant $grant): RedirectResponse
    {
        abort_if((int) $grant->owner_id !== (int) $request->user()->id, 403);

        $this->photoGrantService->revoke($grant, 'manual');

        return back()->with('success', 'Izin akses foto telah dicabut.');
    }

    public function view(Request $request, UserPhoto $photo): StreamedResponse
    {
        abort_unless($this->photoGrantService->canViewPhoto($request->user(), $photo), 403);
        abort_unless($photo->storage_path && Storage::disk('local')->exists($photo->storage_path), 404);

        return Storage::disk('local')->response($photo->storage_path, null, [
            'Content-Type' => $photo->mime_type ?: 'application/octet-stream',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
