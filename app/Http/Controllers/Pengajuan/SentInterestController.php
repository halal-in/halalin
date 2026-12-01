<?php

namespace App\Http\Controllers\Pengajuan;

use App\Http\Controllers\Controller;
use App\Http\Requests\Pengajuan\CancelInterestRequest;
use App\Http\Requests\Pengajuan\StoreInterestRequest;
use App\Models\Interest;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

class SentInterestController extends Controller
{
    /**
     * Fase 1 (B): halaman konfirmasi sebelum mengirim.
     */
    public function create(User $user): never
    {
        Gate::authorize('create', Interest::class);

        abort(501);
    }

    /**
     * Fase 1 (B): kirim pengajuan.
     */
    public function store(StoreInterestRequest $request): never
    {
        abort(501);
    }

    /**
     * Fase 1 (B): batalkan pengajuan. Wajib mengisi `end_type`.
     */
    public function cancel(CancelInterestRequest $request, Interest $interest): never
    {
        abort(501);
    }
}
