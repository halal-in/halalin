<?php

$cv = require __DIR__.'/taaruf_cv.php';
$maximumVisibility = [];
foreach ($cv['sections'] ?? [] as $section) {
    foreach (array_keys($section['fields'] ?? []) as $field) {
        $maximumVisibility[$field] = 'catalog';
    }
}

return [
    // Supply the approved maximum audience for every configured CV field.
    'maximum_visibility' => $maximumVisibility,
];
