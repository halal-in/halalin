<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;

final class PendampingRedemptionAccountContext
{
    public static function ensureMatches(Request $request, User $account): void
    {
        $expected = $request->header('X-Pendamping-Redemption-Account');
        if ($expected !== null && $expected !== (string) $account->id) {
            throw new HttpResponseException(response()->json([
                'code' => 'account_context_changed',
                'message' => 'The active account changed. Reopen the invitation in the intended session.',
            ], 409, ['Cache-Control' => 'private, no-store']));
        }
    }
}
