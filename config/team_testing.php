<?php

return [
    // Enable only on an isolated team database. Registration flags are independent.
    'synthetic_identity' => env('ZAWJAN_TEST_IDENTITY', env('APP_ENV') === 'local') === true,
    'cv_publication' => env('ZAWJAN_TEST_CV_PUBLICATION', env('APP_ENV') === 'local') === true,
    'discovery' => env('ZAWJAN_TEST_DISCOVERY', env('APP_ENV') === 'local') === true,
    'auto_verify_email' => filter_var(env('ZAWJAN_AUTO_VERIFY_EMAIL', env('APP_ENV') === 'local'), FILTER_VALIDATE_BOOL),
];
