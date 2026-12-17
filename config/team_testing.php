<?php

return [
    // Enable only on an isolated team database. Registration flags are independent.
    'synthetic_identity' => env('ZAWJAN_TEST_IDENTITY', env('APP_ENV') === 'local') === true,
];
