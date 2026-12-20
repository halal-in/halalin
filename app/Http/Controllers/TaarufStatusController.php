<?php

namespace App\Http\Controllers;

use App\Actions\Taaruf\CaseAssignments;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Support\AccountProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class TaarufStatusController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $interest = Interest::with(['sender', 'receiver', 'chatRoom'])
            ->where(function ($query) use ($user) {
                $query->where('sender_id', $user->id)
                    ->orWhere('receiver_id', $user->id);
            })
            ->latest()
            ->first();

        return Inertia::render('taaruf/status', [
            'interest' => $interest ? $this->formatInterest($interest, $user->id) : null,
            'onboarding' => $interest ? null : AccountProgress::onboardingPrompt($user),
            'isGuardian' => $user->accountRole() === 'guardian',
        ]);
    }

    private function formatInterest(Interest $interest, int $userId): array
    {
        $current = CaseAssignments::current($interest);

        return [
            'id' => $interest->id,
            'current_stage' => $interest->current_stage,
            'status' => $interest->status,
            'end_reason' => $interest->end_reason,
            'days_elapsed' => (int) $interest->created_at->diffInDays(now()),
            'serious_proposed_at' => $interest->serious_proposed_at?->toISOString(),
            'is_stage4_approved' => $current && $interest->isStage4FourPartyApproved(),
            'user_role' => $userId === $interest->sender_id ? 'sender' : 'receiver',
            'sender_name' => $interest->sender?->name,
            'receiver_name' => $interest->receiver?->name,
            'chat_room' => $interest->chatRoom ? [
                'id' => $interest->chatRoom->id,
                'status' => $interest->chatRoom->status,
                'expires_at' => $interest->chatRoom->expires_at?->toISOString(),
            ] : null,
            'stage1_approvals' => [
                'sender' => ! is_null($interest->sender_approved_at),
                'receiver' => ! is_null($interest->receiver_approved_at),
                'sender_guardian' => $current && ! is_null($interest->sender_guardian_approved_at),
                'receiver_guardian' => $current && ! is_null($interest->receiver_guardian_approved_at),
            ],
            'stage4_approvals' => [
                'sender' => ! is_null($interest->stage4_sender_approved_at),
                'receiver' => ! is_null($interest->stage4_receiver_approved_at),
                'sender_guardian' => $current && ! is_null($interest->stage4_sender_guardian_approved_at),
                'receiver_guardian' => $current && ! is_null($interest->stage4_receiver_guardian_approved_at),
            ],
        ];
    }

    public function approveStage4(Request $request, Interest $interest): RedirectResponse
    {
        DB::transaction(function () use ($interest, $request) {
            $interest = Interest::lockForUpdate()->findOrFail($interest->id);
            Gate::authorize('approveStage4', $interest);

            if ($request->user()->id === $interest->sender_id) {
                $interest->stage4_sender_approved_at = now();
            } else {
                $interest->stage4_receiver_approved_at = now();
            }
            $interest->save();

            if ($interest->isStage4FourPartyApproved()) {
                $interest->update([
                    'serious_proposed_at' => now(),
                ]);

                ChatRoom::where('interest_id', $interest->id)
                    ->update(['status' => 'locked']);
            }
        });

        return back()->with('success', 'Persetujuan Tahap 4 berhasil dicatat.');
    }

    public function pause(Interest $interest): RedirectResponse
    {
        DB::transaction(function () use ($interest) {
            $interest = Interest::lockForUpdate()->findOrFail($interest->id);
            Gate::authorize('pause', $interest);

            $interest->update([
                'status' => $interest->status === 'JEDA' ? 'LANJUT' : 'JEDA',
            ]);
        });

        return back()->with('success', 'Status taaruf berhasil diperbarui.');
    }

    public function terminate(Request $request, Interest $interest): RedirectResponse
    {
        Gate::authorize('terminate', $interest);

        $validated = $request->validate([
            'end_reason' => ['required', 'string', 'max:500'],
        ]);

        $interest->update([
            'status' => 'BERHENTI',
            'end_reason' => $validated['end_reason'],
        ]);

        ChatRoom::where('interest_id', $interest->id)
            ->update(['status' => 'blocked']);

        return back()->with('success', 'Proses taaruf telah diakhiri dengan santun.');
    }
}
