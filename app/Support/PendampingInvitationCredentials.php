<?php

namespace App\Support;

use Illuminate\Contracts\Encryption\Encrypter;
use SensitiveParameter;

class PendampingInvitationCredentials
{
    public function __construct(private readonly Encrypter $encrypter) {}

    public function generate(): string
    {
        return bin2hex(random_bytes(16));
    }

    public function digest(#[SensitiveParameter] string $code): string
    {
        return $this->hash('credential', $code);
    }

    public function fingerprint(#[SensitiveParameter] string $email): string
    {
        return $this->hash('recipient', $email);
    }

    public function version(#[SensitiveParameter] string $digest): string
    {
        return $this->hash('version', $digest);
    }

    private function hash(string $purpose, #[SensitiveParameter] string $value): string
    {
        $key = hash_hkdf('sha256', $this->encrypter->getKey(), 32, "zawjan/pendamping/invitation/$purpose/v1");

        return hash_hmac('sha256', $value, $key);
    }
}
