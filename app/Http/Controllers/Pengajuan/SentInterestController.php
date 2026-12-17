<?php

namespace App\Http\Controllers\Pengajuan;

use App\Actions\Directory\VisibleCandidates;
use App\Actions\Taaruf\CaseAssignments;
use App\Http\Controllers\Controller;
use App\Http\Requests\Pengajuan\CancelInterestRequest;
use App\Http\Requests\Pengajuan\StoreInterestRequest;
use App\Http\Responses\PrivateInertiaPage;
use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class SentInterestController extends Controller
{
    public function create(#[CurrentUser] User $sender, string $publication, VisibleCandidates $directory): Response
    {
        Gate::authorize('create', Interest::class);
        [$candidate, $confirmation] = $this->review($sender, $publication, $directory);

        return PrivateInertiaPage::render(request(), 'pengajuan/konfirmasi', [
            'candidate' => Inertia::always($candidate),
            'confirmation' => Inertia::always($confirmation),
            'deadlineDays' => config('taaruf.response_deadline_days'),
        ]);
    }

    public function store(StoreInterestRequest $request, VisibleCandidates $directory): RedirectResponse
    {
        $sender = $request->user();
        $data = $request->validated();

        $interest = DB::transaction(function () use ($sender, $data, $directory) {
            // Serialize competing proposals and assignment changes on the same participants.
            $owner = CvPublication::whereKey($data['publication_id'])->select('user_id');
            $parties = User::whereKey($sender->id)->orWhereIn('id', $owner)
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            abort_unless($parties->count() === 2 && $parties->has($sender->id), 404);

            [, $confirmation, $case] = $this->review($parties[$sender->id], (string) $data['publication_id'], $directory);
            if (! $case || ! $parties->has($case->receiver_id) || ! hash_equals($confirmation, $data['confirmation'])) {
                throw ValidationException::withMessages(['confirmation' => 'Pengajuan berubah. Periksa kembali calon dan pendamping sebelum mengirim.']);
            }

            $case->fill([
                'current_stage' => 1,
                'status' => Interest::STATUS_JEDA,
                'sender_approved_at' => now(),
                'message' => $data['message'] ?? null,
                'response_expires_at' => now()->addDays(config('taaruf.response_deadline_days')),
            ])->saveOrFail();

            return $case;
        }, 3);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengajuan berhasil dikirim.']);

        return to_route('pengajuan.show', $interest);
    }

    /** @return array{array, ?string, ?Interest} */
    private function review(User $sender, string $publication, VisibleCandidates $directory): array
    {
        $result = $directory->show($sender, $publication);
        abort_unless(($result['state'] ?? null) === 'visible', 404);

        $case = CaseAssignments::forProposal($sender, $result['ownerId']);
        $confirmation = $case ? hash_hmac('sha256', json_encode([
            $sender->id, $result['candidate'], $result['version'],
            $case->sender_assignment_id, $case->receiver_assignment_id,
        ], JSON_THROW_ON_ERROR), config('app.key')) : null;

        return [$result['candidate'], $confirmation, $case];
    }

    /**
     * Fase 1 (B): batalkan pengajuan yang masih menunggu jawaban penerima.
     */
    public function cancel(
        CancelInterestRequest $request,
        #[CurrentUser] User $user,
        Interest $interest,
    ): RedirectResponse {
        $reason = $request->validated('end_reason');

        DB::transaction(function () use ($user, $interest, $reason): void {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();

            abort_if(
                $locked === null
                    || $locked->sender_id !== $user->id
                    || ! $locked->isAwaitingResponse()
                    || $locked->isResponseExpired(),
                403,
            );

            $locked->update([
                'status' => Interest::STATUS_BERHENTI,
                'end_type' => Interest::END_CANCELLED,
                'end_reason' => $reason,
                'ended_by' => $user->id,
                'ended_at' => now(),
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengajuan telah dibatalkan.',
        ]);

        return to_route('pengajuan.index', ['tab' => 'terkirim']);
    }
}
