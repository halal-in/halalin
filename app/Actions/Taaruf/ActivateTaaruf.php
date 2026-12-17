<?php

namespace App\Actions\Taaruf;

use App\Models\ChatRoom;
use App\Models\Interest;
use Illuminate\Support\Facades\DB;

class ActivateTaaruf
{
    /**
     * Aktifkan ta'aruf setelah keempat pihak setuju
     * (`Interest::isFourPartyApproved()`): status menjadi LANJUT, tahap 2,
     * dan ruang chat dibuat.
     *
     * Ruang chat dibuat dengan status `locked`, sehingga calon belum bisa
     * mengirim pesan. Membukanya (`unlocked`) adalah tugas portal wali setelah
     * `sender_guardian_chat_approved_at` dan `receiver_guardian_chat_approved_at`
     * terisi. Ruang yang sudah ada tidak diubah statusnya, dan `expires_at`
     * tidak diisi di sini.
     *
     * Idempoten dan aman dipanggil dari mana saja (penerimaan calon maupun
     * persetujuan wali).
     *
     * @return bool true hanya jika ta'aruf baru saja diaktifkan oleh panggilan ini
     */
    public function execute(Interest $interest): bool
    {
        $activated = DB::transaction(function () use ($interest): bool {
            $locked = Interest::query()->whereKey($interest->getKey())->lockForUpdate()->first();

            if ($locked === null
                || $locked->status !== Interest::STATUS_JEDA
                || $locked->current_stage !== 1
                || ! CaseAssignments::current($locked)
                || ! $locked->isFourPartyApproved()) {
                return false;
            }

            $locked->update([
                'status' => Interest::STATUS_LANJUT,
                'current_stage' => 2,
            ]);

            ChatRoom::firstOrCreate(['interest_id' => $locked->id], ['status' => 'locked']);

            return true;
        });

        if ($activated) {
            $interest->refresh();
        }

        return $activated;
    }
}
