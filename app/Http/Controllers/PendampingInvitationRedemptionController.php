<?php

namespace App\Http\Controllers;

use App\Actions\RedeemPendampingInvitation;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use App\Support\PendampingInvitationEligibility;
use App\Support\PendampingRedemptionAccountContext;
use App\Support\RegistrationPolicies;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Laravel\Fortify\Features;
use Symfony\Component\HttpFoundation\Response;

class PendampingInvitationRedemptionController extends Controller
{
    public function entry(Request $request): Response
    {
        $private = ['Cache-Control' => 'private, no-store', 'Referrer-Policy' => 'no-referrer'];
        if ($request->query->has('code') || $request->query->has('invitation_code')) {
            return redirect()->route('pendamping.invitation.entry', [], 302, $private);
        }

        $account = $request->user();
        $state = match (true) {
            ! $account instanceof User => 'guest',
            ! $account->hasVerifiedEmail() => 'unconfirmed',
            PendampingInvitationEligibility::permits($account, 'wali') => 'ready',
            default => 'ineligible',
        };

        $destination = match ([$state, $request->query('continue')]) {
            ['guest', 'sign-in'] => 'login',
            ['unconfirmed', 'confirm-email'] => 'verification.notice',
            default => null,
        };
        if ($destination !== null) {
            $request->session()->put('url.intended', route('pendamping.invitation.entry'));

            // An explicit empty fragment prevents redirect inheritance.
            return redirect()->to(route($destination).'#', 302, $private);
        }

        Inertia::encryptHistory();
        $response = Inertia::render('pendamping/redeem-invitation', [
            'recipientState' => $state,
            'recipientAccountContext' => $account instanceof User ? (string) $account->id : null,
            'canRegister' => $state === 'guest'
                && Features::enabled(Features::registration())
                && RegistrationPolicies::available(),
        ])->toResponse($request);
        $response->headers->add($private);

        return $response;
    }

    public function store(Request $request, RedeemPendampingInvitation $redemption): JsonResponse
    {
        $account = $request->user();
        abort_unless($account instanceof User, 403);
        PendampingRedemptionAccountContext::ensureMatches($request, $account);

        $body = $request->isJson() ? $request->json()->all() : $request->request->all();
        $data = Validator::make($body, ['code' => PendampingInvitationCredentials::CODE_RULES])->validate();

        $assignment = $redemption->accept($account, $data['code']);

        return response()->json([
            'status' => 'pending_eligibility',
            'assignment_id' => $assignment->id,
        ], 201, ['Cache-Control' => 'private, no-store']);
    }
}
