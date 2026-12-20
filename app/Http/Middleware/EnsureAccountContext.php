<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $values = $request->headers->all('X-Account-Context');
        $accountId = $request->user()?->getAuthIdentifier();

        if ($accountId === null || $values !== [(string) $accountId]) {
            return response()->json(['code' => 'account_context_changed'], 409, [
                'Cache-Control' => 'private, no-store',
            ]);
        }

        $response = $next($request);
        if ($request->isMethodSafe()) {
            $response->headers->set('Cache-Control', 'private, no-store');
        }

        return $response;
    }
}
