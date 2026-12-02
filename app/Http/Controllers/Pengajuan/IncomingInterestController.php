<?php

namespace App\Http\Controllers\Pengajuan;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pengajuan\DeclineInterestRequest;
use App\Models\Interest;
use Illuminate\Support\Facades\Gate;

class IncomingInterestController extends Controller
{
    /**
     * Fase 1 (A): terima pengajuan.
     */
    public function accept(Interest $interest): never
    {
        Gate::authorize('respond', $interest);

        abort(501);
    }

    /**
     * Fase 1 (A): tolak pengajuan. Wajib mengisi `end_type`.
     */
    public function decline(DeclineInterestRequest $request, Interest $interest): never
    {
        abort(501);
    }
}
