<?php

namespace App\Actions\Fortify;

use Illuminate\Auth\Listeners\SendEmailVerificationNotification;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class SendRegistrationVerification extends SendEmailVerificationNotification
{
    public function handle($event): void
    {
        try {
            parent::handle($event);
        } catch (TransportExceptionInterface) {
            // The account exists. Let Fortify sign the user in so they can resend.
            Log::warning('Registration verification email could not be delivered.');
        }
    }
}
