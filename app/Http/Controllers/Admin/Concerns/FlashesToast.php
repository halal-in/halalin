<?php

namespace App\Http\Controllers\Admin\Concerns;

use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

/** Redirect back with the project's flash toast (see resources/js/hooks/use-flash-toast.ts). */
trait FlashesToast
{
    protected function toastBack(string $message, string $type = 'success'): RedirectResponse
    {
        Inertia::flash('toast', ['type' => $type, 'message' => $message]);

        return back();
    }
}
