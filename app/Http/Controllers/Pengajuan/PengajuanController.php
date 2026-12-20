<?php

namespace App\Http\Controllers\Pengajuan;

use App\Actions\Taaruf\CaseAssignments;
use App\Actions\Taaruf\GetIncomingInterests;
use App\Actions\Taaruf\GetSentInterests;
use App\Actions\Taaruf\PresentInterestCard;
use App\Actions\Taaruf\PresentLastMessage;
use App\Http\Controllers\Controller;
use App\Models\GuardianInvitation;
use App\Models\Interest;
use App\Models\PendampingAssociation;
use App\Models\User;
use App\Support\AccountProgress;
use App\Support\PendampingInvitationEligibility;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PengajuanController extends Controller
{
    /**
     * Daftar pengajuan masuk, terkirim, dan undangan wali pendamping.
     */
    public function index(
        Request $request,
        #[CurrentUser] User $user,
        GetIncomingInterests $incoming,
        GetSentInterests $sent,
    ): Response {
        $role = $user->accountRole();

        if ($role === 'guardian') {
            $invitations = GuardianInvitation::query()
                ->where('guardian_id', $user->id)
                ->with('candidate:id,name,location')
                ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
                ->latest('id')
                ->get()
                ->map(fn (GuardianInvitation $invitation) => $this->presentIncomingGuardianInvitation($invitation))
                ->values()
                ->all();

            $used = $user->pendampingAssignments()->count();
            $limit = Config::integer('pendamping.capacity');

            return Inertia::render('pengajuan/index', [
                'role' => 'guardian',
                'onboarding' => AccountProgress::onboardingPrompt($user),
                'tab' => 'masuk',
                'incoming' => [],
                'sent' => [],
                'hasActiveProcess' => false,
                'hasGuardian' => false,
                'linkedGuardian' => null,
                'guardianInvitations' => [],
                'guardianSearchResults' => [],
                'guardianQuery' => '',
                'incomingGuardianInvitations' => $invitations,
                'guardianCapacity' => [
                    'used' => $used,
                    'limit' => $limit,
                    'available' => max(0, $limit - $used),
                ],
                'accountContext' => (string) $user->id,
            ]);
        }

        $rawTab = $request->query('tab');
        $tab = match ($rawTab) {
            'terkirim' => 'terkirim',
            'wali', 'guardians' => 'wali',
            default => 'masuk',
        };

        $hasGuardian = $user->guardian()->exists() || $user->pendampingAssociation()->exists();
        $linkedGuardian = null;
        $sentInvitations = collect();
        $searchQuery = '';
        $searchResults = [];

        if ($tab === 'wali') {
            $association = $user->pendampingAssociation()->with('pendamping:id,name,email')->first();
            $legacyGuardian = $association ? null : $user->guardian()->with('user:id,name,email')->first();
            $linkedUser = $association?->pendamping ?? $legacyGuardian?->user;

            $linkedGuardian = $linkedUser ? [
                'id' => $linkedUser->id,
                'name' => $linkedUser->name,
                'email' => $linkedUser->email,
                'source' => $association ? 'pendamping' : 'guardian',
                'acceptedAt' => ($association?->accepted_at ?? $legacyGuardian?->created_at)?->toIso8601String(),
            ] : null;

            $sentInvitations = GuardianInvitation::query()
                ->where('candidate_id', $user->id)
                ->with('guardian:id,name,email')
                ->latest('id')
                ->get();

            $searchQuery = is_string($request->query('q')) ? trim($request->query('q')) : '';

            if ($searchQuery !== '') {
                $pendingGuardianIds = $sentInvitations
                    ->where('status', GuardianInvitation::STATUS_PENDING)
                    ->pluck('guardian_id')
                    ->all();

                $searchResults = User::query()
                    ->whereHas('role', fn ($q) => $q->whereIn('name', ['guardian', 'wali']))
                    ->whereKeyNot($user->id)
                    ->where('is_blocked', false)
                    ->where(function ($q) use ($searchQuery) {
                        $q->where('name', 'like', "%{$searchQuery}%")
                            ->orWhere('email', 'like', "%{$searchQuery}%");
                    })
                    ->orderBy('name')
                    ->limit(20)
                    ->get(['id', 'name', 'email'])
                    ->map(fn (User $guardian) => [
                        'id' => $guardian->id,
                        'name' => $guardian->name,
                        'email' => $guardian->email,
                        'invitationStatus' => $linkedUser?->id === $guardian->id
                            ? GuardianInvitation::STATUS_ACCEPTED
                            : (in_array($guardian->id, $pendingGuardianIds, true) ? GuardianInvitation::STATUS_PENDING : null),
                        'isLinked' => $linkedUser?->id === $guardian->id,
                    ])
                    ->values()
                    ->all();
            }
        }

        return Inertia::render('pengajuan/index', [
            'role' => 'candidate',
            'onboarding' => AccountProgress::onboardingPrompt($user),
            'tab' => $tab,
            'incoming' => $incoming->execute($user),
            'sent' => $sent->execute($user),
            'hasActiveProcess' => Interest::userHasActiveProcess($user->id),
            'hasGuardian' => $hasGuardian,
            'linkedGuardian' => $linkedGuardian,
            'guardianInvitations' => $sentInvitations
                ->map(fn (GuardianInvitation $invitation) => $this->presentSentGuardianInvitation($invitation))
                ->values()
                ->all(),
            'guardianSearchResults' => $searchResults,
            'guardianQuery' => $searchQuery,
            'incomingGuardianInvitations' => [],
            'guardianCapacity' => null,
            'accountContext' => (string) $user->id,
        ]);
    }

    /**
     * Detail satu pengajuan dari sudut pandang calon.
     */
    public function show(
        #[CurrentUser] User $user,
        Interest $interest,
        PresentInterestCard $presenter,
        PresentLastMessage $lastMessage,
    ): Response {
        Gate::authorize('viewAsCandidate', $interest);

        $interest->markExpiredIfNeeded();

        $mode = match (true) {
            $interest->status === Interest::STATUS_BERHENTI => 'ended',
            $interest->receiver_id === $user->id => 'incoming',
            default => 'sent',
        };

        return Inertia::render('pengajuan/show', [
            'mode' => $mode,
            'interest' => $presenter->execute($interest, $user),
            'lastMessage' => $mode === 'ended' ? $lastMessage->execute($interest, $user) : null,
        ]);
    }

    /**
     * Kirim undangan wali pendamping langsung ke akun wali.
     */
    public function inviteGuardian(
        Request $request,
        #[CurrentUser] User $user,
    ): RedirectResponse {
        $validated = $request->validate([
            'guardian_id' => ['required', 'integer', 'exists:users,id'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);

        $guardian = User::query()->with('role')->findOrFail($validated['guardian_id']);

        if ($guardian->id === $user->id || $guardian->accountRole() !== 'guardian' || $guardian->isSanctioned()) {
            throw ValidationException::withMessages([
                'guardian_id' => 'Undangan hanya dapat dikirim ke akun berperan Wali yang aktif.',
            ]);
        }

        $alreadyLinked = $user->pendampingAssociation()->where('pendamping_id', $guardian->id)->exists()
            || $user->guardian()->where('user_id', $guardian->id)->exists();

        if ($alreadyLinked) {
            throw ValidationException::withMessages([
                'guardian_id' => 'Akun wali ini sudah terhubung sebagai pendamping Anda.',
            ]);
        }

        $alreadyPending = GuardianInvitation::query()
            ->where('candidate_id', $user->id)
            ->where('guardian_id', $guardian->id)
            ->where('status', GuardianInvitation::STATUS_PENDING)
            ->exists();

        if ($alreadyPending) {
            Inertia::flash('toast', [
                'type' => 'info',
                'message' => 'Undangan ke wali ini masih menunggu jawaban.',
            ]);

            return to_route('pengajuan.index', ['tab' => 'wali']);
        }

        $defaultMessage = "{$user->name} meminta Anda menjadi wali pendamping dalam proses ta'arufnya.";
        $message = isset($validated['message']) && trim($validated['message']) !== ''
            ? trim($validated['message'])
            : $defaultMessage;

        GuardianInvitation::create([
            'candidate_id' => $user->id,
            'guardian_id' => $guardian->id,
            'status' => GuardianInvitation::STATUS_PENDING,
            'message' => $message,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Undangan wali berhasil dikirim.',
        ]);

        return to_route('pengajuan.index', ['tab' => 'wali']);
    }

    /**
     * Batalkan undangan wali yang masih menunggu jawaban.
     */
    public function cancelGuardianInvitation(
        #[CurrentUser] User $user,
        GuardianInvitation $invitation,
    ): RedirectResponse {
        abort_unless(
            $invitation->candidate_id === $user->id
                && $invitation->status === GuardianInvitation::STATUS_PENDING,
            403,
        );

        $invitation->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Undangan wali dibatalkan.',
        ]);

        return to_route('pengajuan.index', ['tab' => 'wali']);
    }

    /**
     * Terima undangan pendampingan oleh akun wali.
     */
    public function acceptGuardianInvitation(
        #[CurrentUser] User $guardian,
        GuardianInvitation $invitation,
    ): RedirectResponse {
        abort_unless($invitation->guardian_id === $guardian->id, 403);

        DB::transaction(function () use ($guardian, $invitation): void {
            $locked = GuardianInvitation::query()
                ->whereKey($invitation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless($locked->guardian_id === $guardian->id, 403);

            if ($locked->status !== GuardianInvitation::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'invitation' => 'Undangan ini sudah ditanggapi sebelumnya.',
                ]);
            }

            $ids = [$locked->candidate_id, $guardian->id];
            sort($ids, SORT_NUMERIC);

            $users = User::query()
                ->with('role')
                ->whereKey($ids)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $candidate = $users->get($locked->candidate_id);
            $lockedGuardian = $users->get($guardian->id);

            abort_if(
                $candidate === null
                    || $lockedGuardian === null
                    || ! PendampingInvitationEligibility::permits($lockedGuardian, 'guardian')
                    || ! PendampingInvitationEligibility::permits($candidate, 'candidate'),
                403,
                'Akun ini tidak dapat menerima undangan pendampingan.',
            );

            $occupied = $lockedGuardian->pendampingAssignments()
                ->where('participant_id', '<>', $candidate->id)
                ->count();

            if ($occupied >= Config::integer('pendamping.capacity')) {
                throw ValidationException::withMessages([
                    'invitation' => 'Kapasitas pendampingan akun Anda sudah penuh.',
                ]);
            }

            $existing = PendampingAssociation::query()
                ->where('participant_id', $candidate->id)
                ->lockForUpdate()
                ->first();

            if ($existing !== null) {
                CaseAssignments::pauseFor($existing);
                $existing->delete();
            }

            $candidate->pendampingAssociation()->create([
                'pendamping_id' => $lockedGuardian->id,
                'accepted_at' => now('UTC'),
            ]);

            $locked->update([
                'status' => GuardianInvitation::STATUS_ACCEPTED,
                'responded_at' => now(),
            ]);

            GuardianInvitation::query()
                ->where('candidate_id', $candidate->id)
                ->where('id', '<>', $locked->id)
                ->where('status', GuardianInvitation::STATUS_PENDING)
                ->update([
                    'status' => GuardianInvitation::STATUS_DECLINED,
                    'responded_at' => now(),
                ]);
        }, 3);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Undangan pendampingan diterima.',
        ]);

        return to_route('pengajuan.index');
    }

    /**
     * Tolak undangan pendampingan oleh akun wali.
     */
    public function declineGuardianInvitation(
        #[CurrentUser] User $guardian,
        GuardianInvitation $invitation,
    ): RedirectResponse {
        abort_unless($invitation->guardian_id === $guardian->id, 403);

        DB::transaction(function () use ($guardian, $invitation): void {
            $locked = GuardianInvitation::query()
                ->whereKey($invitation->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless($locked->guardian_id === $guardian->id, 403);

            if ($locked->status !== GuardianInvitation::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'invitation' => 'Undangan ini sudah ditanggapi sebelumnya.',
                ]);
            }

            $locked->update([
                'status' => GuardianInvitation::STATUS_DECLINED,
                'responded_at' => now(),
            ]);
        }, 3);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Undangan pendampingan ditolak.',
        ]);

        return to_route('pengajuan.index');
    }

    /** @return array<string, mixed> */
    private function presentSentGuardianInvitation(GuardianInvitation $invitation): array
    {
        return [
            'id' => $invitation->id,
            'guardianId' => $invitation->guardian_id,
            'guardianName' => $invitation->guardian?->name ?? 'Wali',
            'guardianEmail' => $invitation->guardian?->email,
            'status' => $invitation->status,
            'message' => $invitation->message,
            'createdAt' => $invitation->created_at?->toIso8601String(),
            'respondedAt' => $invitation->responded_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function presentIncomingGuardianInvitation(GuardianInvitation $invitation): array
    {
        return [
            'id' => $invitation->id,
            'candidateName' => $invitation->candidate?->name ?? 'Calon',
            'candidateLocation' => $invitation->candidate?->location,
            'status' => $invitation->status,
            'message' => $invitation->message,
            'createdAt' => $invitation->created_at?->toIso8601String(),
            'respondedAt' => $invitation->responded_at?->toIso8601String(),
        ];
    }
}
