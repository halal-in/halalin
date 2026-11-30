<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Laravel\Fortify\Http\Controllers\EmailVerificationNotificationController;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class ResendVerificationNotification extends EmailVerificationNotificationController
{
    public function store(Request $request): mixed
    {
        try {
            return parent::store($request);
        } catch (TransportExceptionInterface) {
            Log::warning('Resent verification email could not be delivered.');

            if ($request->wantsJson()) {
                return response()->json(['message' => __('The verification email could not be sent. Try again later.')], 503);
            }

            return to_route('verification.notice')->with('status', 'verification-link-failed');
        }
    }
}
