<?php

namespace App\Support;

use App\Models\User;

/** The message a sanctioned participant sees at login or when signed out. */
final class SanctionMessage
{
    public static function for(User $user): string
    {
        if ($user->is_blocked) {
            return "Akun Anda diblokir karena pelanggaran adab ta'aruf. Hubungi tim Zawjan untuk klarifikasi.";
        }

        return 'Akun Anda ditangguhkan sampai '
            .$user->suspended_until->locale('id')->translatedFormat('d F Y H:i').'.';
    }
}
