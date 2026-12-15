<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Menolak email, nomor telepon, dan tautan WhatsApp/Telegram di teks bebas,
 * agar kontak tidak bertukar di luar pendampingan wali.
 *
 * Nilai null atau string kosong lolos; aturan `nullable` tetap di Form Request.
 */
class NoContactInfo implements ValidationRule
{
    /** Jumlah digit minimum yang dianggap nomor telepon. */
    private const MIN_PHONE_DIGITS = 9;

    private const EMAIL_PATTERNS = [
        // nama@domain.com, nama@domain
        '/[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}\-]+/u',
        // nama [at] domain [dot] com, nama (at) domain, nama {at} domain
        '/[\p{L}\p{N}._%+\-]+\s*[\[\(\{]\s*at\s*[\]\)\}]\s*[\p{L}\p{N}\-]+/iu',
    ];

    private const LINK_PATTERN = '/\b(?:wa\.me|t\.me|telegram\.me|(?:api|chat)\.whatsapp\.com)\b/i';

    /** Deretan angka yang boleh dipisah spasi, -, ., (, ). */
    private const DIGIT_RUN_PATTERN = '/\+?\d(?:[\s\-.()]*\d)*/u';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '' || ! is_string($value)) {
            return;
        }

        if ($this->containsContactInfo($value)) {
            $fail('Demi menjaga adab ta\'aruf, :attribute tidak boleh memuat email, nomor telepon, atau tautan kontak.');
        }
    }

    private function containsContactInfo(string $value): bool
    {
        foreach (self::EMAIL_PATTERNS as $pattern) {
            if (preg_match($pattern, $value) === 1) {
                return true;
            }
        }

        if (preg_match(self::LINK_PATTERN, $value) === 1) {
            return true;
        }

        preg_match_all(self::DIGIT_RUN_PATTERN, $value, $matches);

        foreach ($matches[0] as $run) {
            if (strlen((string) preg_replace('/\D/', '', $run)) >= self::MIN_PHONE_DIGITS) {
                return true;
            }
        }

        return false;
    }
}
