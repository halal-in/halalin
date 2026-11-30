<?php

namespace App\Support;

use Illuminate\Support\Facades\Config;

class RegistrationPolicies
{
    /**
     * @return array<string, array{version: string, url: string, status: string}>
     */
    public static function current(): array
    {
        $configured = Config::array('registration.policies');
        $policies = [];

        foreach (['terms_of_service', 'privacy_policy', 'taaruf_acknowledgement'] as $identifier) {
            $policy = $configured[$identifier] ?? null;
            $version = $policy['version'] ?? null;
            $url = $policy['url'] ?? null;
            $status = $policy['status'] ?? null;

            abort_unless(
                is_string($version) && $version !== '' && trim($version) === $version && mb_strlen($version) <= 50
                && is_string($url) && str_starts_with($url, 'https://') && filter_var($url, FILTER_VALIDATE_URL) !== false
                && ($status === 'approved' || ($status === 'draft' && app()->environment('testing'))),
                503,
                __('Registration is temporarily unavailable.'),
            );

            $policies[$identifier] = ['version' => $version, 'url' => $url, 'status' => $status];
        }

        return $policies;
    }
}
