<?php

return [
    'capacity' => max(0, (int) env('PENDAMPING_CAPACITY', 3)),
    // Only for isolated environments with synthetic identity checks.
    'termination_enabled' => env('ZAWJAN_TEST_TERMINATION', env('APP_ENV') === 'local') === true
        && env('ZAWJAN_TEST_IDENTITY', env('APP_ENV') === 'local') === true,
];
