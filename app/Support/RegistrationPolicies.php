<?php

namespace App\Support;

use Illuminate\Support\Facades\Config;

class RegistrationPolicies
{
    public const PLACEHOLDER_VERSION = 'placeholder-0.1';

    public const DOCUMENTS = [
        'terms_of_service' => 'Ketentuan Layanan',
        'privacy_policy' => 'Pemberitahuan Privasi',
        'taaruf_acknowledgement' => 'Pernyataan Tujuan Ta’aruf',
    ];

    public static function placeholderPath(string $identifier): string
    {
        return resource_path('policies/'.self::PLACEHOLDER_VERSION.'/'.$identifier.'.md');
    }

    public static function available(): bool
    {
        return self::configuredPolicies() !== null;
    }

    /**
     * @return array<string, array{version: string, url: string, status: string}>
     */
    public static function current(): array
    {
        $policies = self::configuredPolicies();

        abort_if($policies === null, 503, __('Registration is temporarily unavailable.'));

        return $policies;
    }

    /**
     * @return array<string, array{version: string, url: string, status: string}>|null
     */
    private static function configuredPolicies(): ?array
    {
        $configured = Config::array('registration.policies');
        $policies = [];

        // A partially configured release must never mix approved and placeholder documents.
        if ($configured === [] && Config::boolean('registration.use_placeholders')) {
            foreach (array_keys(self::DOCUMENTS) as $identifier) {
                if (! is_readable(self::placeholderPath($identifier))) {
                    return null;
                }

                $policies[$identifier] = [
                    'version' => self::PLACEHOLDER_VERSION,
                    'url' => route('registration.policy', ['document' => $identifier], absolute: false),
                    'status' => 'placeholder',
                ];
            }

            return $policies;
        }

        foreach (array_keys(self::DOCUMENTS) as $identifier) {
            $policy = $configured[$identifier] ?? null;
            $version = $policy['version'] ?? null;
            $url = $policy['url'] ?? null;
            $status = $policy['status'] ?? null;

            if (! (
                is_string($version) && $version !== '' && trim($version) === $version && mb_strlen($version) <= 50
                && is_string($url) && str_starts_with($url, 'https://') && filter_var($url, FILTER_VALIDATE_URL) !== false
                && ($status === 'approved' || ($status === 'draft' && app()->environment('testing')))
            )) {
                return null;
            }

            $policies[$identifier] = ['version' => $version, 'url' => $url, 'status' => $status];
        }

        return $policies;
    }
}
