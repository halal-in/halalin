<?php

namespace App\Actions\Taaruf;

use App\Models\Interest;

class ActivateTaaruf
{
    /**
     * Fase 1 (A): aktifkan ta'aruf setelah keempat pihak setuju
     * (`Interest::isFourPartyApproved()`).
     *
     * @return bool true jika ta'aruf baru saja diaktifkan
     */
    public function execute(Interest $interest): bool
    {
        return false;
    }
}
