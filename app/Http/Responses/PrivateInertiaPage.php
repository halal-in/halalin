<?php

namespace App\Http\Responses;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class PrivateInertiaPage
{
    /** @param array<string, mixed> $props */
    public static function render(Request $request, string $component, array $props = []): Response
    {
        Inertia::encryptHistory();

        $response = Inertia::render($component, $props)->toResponse($request);
        $response->headers->add(['Cache-Control' => 'private, no-store', 'Referrer-Policy' => 'no-referrer']);

        return $response;
    }
}
