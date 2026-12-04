<?php

namespace App\Http\Controllers;

use App\Actions\TerminatePendampingAssociation;
use App\Models\PendampingAssociation;
use App\Models\User;
use App\Support\PendampingInvitationEligibility;
use App\Support\PendampingRedemptionAccountContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Config;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PendampingAssociationController extends Controller
{
    private const PRIVATE_HEADERS = ['Cache-Control' => 'private, no-store'];

    public function management(Request $request): HttpResponse
    {
        $account = $this->account($request);
        $role = $account->role?->name;
        abort_unless(
            ($role === 'user' || $role === 'wali') && PendampingInvitationEligibility::permits($account, $role),
            403,
        );

        Inertia::encryptHistory();
        $response = Inertia::render('pendamping/association-management', [
            'mode' => $role === 'user' ? 'participant' : 'pendamping',
            'accountContext' => (string) $account->id,
        ])->toResponse($request);
        $response->headers->add(self::PRIVATE_HEADERS + ['Referrer-Policy' => 'no-referrer']);

        return $response;
    }

    public function show(Request $request): JsonResponse
    {
        $account = $this->account($request);
        PendampingRedemptionAccountContext::ensureMatches($request, $account);

        $canViewName = PendampingInvitationEligibility::permits($account, 'user');
        $query = $account->pendampingAssociation();
        if ($canViewName) {
            $query->with('pendamping:id,name');
        }
        $association = $query->first();
        $this->authorizeRead($canViewName, $association !== null);

        return response()->json([
            'association' => $association === null ? null : [
                ...$this->details($association),
                'pendamping_name' => $canViewName ? $association->pendamping?->name : null,
            ],
        ], 200, self::PRIVATE_HEADERS);
    }

    public function assignments(Request $request): JsonResponse
    {
        $account = $this->account($request);
        PendampingRedemptionAccountContext::ensureMatches($request, $account);

        $canViewName = PendampingInvitationEligibility::permits($account, 'wali');
        $query = $account->pendampingAssignments();
        if ($canViewName) {
            $query->with('participant:id,name');
        }
        $assignments = $query->orderBy('id')->get();
        $this->authorizeRead($canViewName, $assignments->isNotEmpty());
        $used = $assignments->count();
        $limit = Config::integer('pendamping.capacity');

        return response()->json([
            'assignments' => $assignments->map(fn (PendampingAssociation $assignment) => [
                ...$this->details($assignment),
                'participant_name' => $canViewName ? $assignment->participant?->name : null,
            ])->all(),
            'capacity' => ['limit' => $limit, 'used' => $used, 'available' => max(0, $limit - $used)],
        ], 200, self::PRIVATE_HEADERS);
    }

    public function destroy(Request $request, string $assignment, TerminatePendampingAssociation $termination): Response
    {
        $id = filter_var($assignment, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        abort_if($id === false, 404);
        $termination->handle($this->account($request), $id);

        return response()->noContent(204, self::PRIVATE_HEADERS);
    }

    private function account(Request $request): User
    {
        $account = $request->user();
        abort_unless($account instanceof User, 403);

        return $account;
    }

    private function authorizeRead(bool $eligible, bool $hasAssignment): void
    {
        // Keep the assignment ID reachable for a party who can only relinquish it.
        abort_unless($eligible || ($hasAssignment && Config::boolean('pendamping.termination_enabled')), 403);
    }

    /** @return array{assignment_id: int, status: 'pending_eligibility', accepted_at: string} */
    private function details(PendampingAssociation $association): array
    {
        return [
            'assignment_id' => $association->id,
            'status' => 'pending_eligibility',
            'accepted_at' => $association->accepted_at->utc()->toIso8601String(),
        ];
    }
}
