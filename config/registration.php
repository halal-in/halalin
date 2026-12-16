<?php

return [
    // Team trials only. A configured release registry always takes precedence.
    'use_placeholders' => env('REGISTRATION_USE_PLACEHOLDERS', env('APP_ENV') === 'local') === true,

    // Add approved, published documents here after legal and project approval.
    // Each entry has a version, an HTTPS document URL, and a status of approved.
    'policies' => [],
];
