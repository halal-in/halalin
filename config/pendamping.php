<?php

return [
    'capacity' => max(0, (int) env('PENDAMPING_CAPACITY', 3)),
    // Enable live termination only after case pause and revocation are coordinated.
    'termination_enabled' => false,
];
