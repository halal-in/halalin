<?php

namespace App\Http\Responses;

use Inertia\Inertia;
use Laravel\Fortify\Http\Responses\LogoutResponse as FortifyLogoutResponse;
use Symfony\Component\HttpFoundation\Response;

class LogoutResponse extends FortifyLogoutResponse
{
    public function toResponse($request): Response
    {
        if ($request->hasSession()) {
            Inertia::clearHistory();
        }

        return parent::toResponse($request);
    }
}
