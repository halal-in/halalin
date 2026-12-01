<?php

namespace App\Http\Controllers;

use App\Actions\RedeemPendampingInvitation;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PendampingInvitationRedemptionController extends Controller
{
    public function entry(Request $request): RedirectResponse
    {
        return redirect()->route($request->user() === null ? 'login' : 'dashboard', [], 302, [
            'Cache-Control' => 'private, no-store',
            'Referrer-Policy' => 'no-referrer',
        ]);
    }

    public function store(Request $request, RedeemPendampingInvitation $redemption): JsonResponse
    {
        $account = $request->user();
        abort_unless($account instanceof User, 403);
        $body = $request->isJson() ? $request->json()->all() : $request->request->all();
        $data = Validator::make($body, ['code' => PendampingInvitationCredentials::CODE_RULES])->validate();

        $assignment = $redemption->accept($account, $data['code']);

        return response()->json([
            'status' => 'pending_eligibility',
            'assignment_id' => $assignment->id,
        ], 201, ['Cache-Control' => 'private, no-store']);
    }
}
