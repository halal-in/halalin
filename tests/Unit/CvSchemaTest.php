<?php

test('the private CV questionnaire follows the approved section and field order', function () {
    $schema = require __DIR__.'/../../config/taaruf_cv.php';

    $outline = array_map(
        static fn (array $section): array => [$section['title'], array_keys($section['fields'])],
        $schema['sections'],
    );

    expect($outline)->toBe([
        'dasar' => ['Data dasar', ['displayName', 'city', 'maritalStatus', 'education', 'occupation']],
        'tentang' => ['Tentang saya', ['about', 'hobbies']],
        'tujuan' => ['Tujuan dan kesiapan menikah', ['readiness', 'timeline']],
        'kriteria' => ['Kriteria calon', ['criteria']],
        'domisili' => ['Rencana domisili', ['relocation']],
        'nilai' => ['Nilai dan komunikasi', ['values', 'communication']],
    ]);
});

test('each CV field retains its approved label, input, requiredness, and limit or options', function () {
    $schema = require __DIR__.'/../../config/taaruf_cv.php';
    $fields = array_merge(...array_column($schema['sections'], 'fields'));

    // Each expected row comes from the reviewed questionnaire.
    $approved = [
        'displayName' => ['Nama tampilan', 'text', true, 40],
        'city' => ['Kota domisili', 'text', true, 40],
        'maritalStatus' => ['Status perkawinan (dinyatakan)', 'select', true, ['Belum pernah menikah', 'Cerai hidup', 'Cerai mati']],
        'education' => ['Pendidikan terakhir', 'select', true, ['SMA/sederajat', 'Diploma', 'Sarjana', 'Magister', 'Doktor', 'Lainnya']],
        'occupation' => ['Pekerjaan / aktivitas', 'text', true, 60],
        'about' => ['Perkenalan singkat', 'textarea', true, 600],
        'hobbies' => ['Kegiatan yang disukai', 'text', false, 120],
        'readiness' => ['Kesiapan menikah', 'textarea', true, 500],
        'timeline' => ['Perkiraan waktu', 'select', false, ['Dalam 6 bulan', '6–12 bulan', 'Lebih dari 12 bulan', 'Belum ditentukan']],
        'criteria' => ['Kriteria yang Anda harapkan', 'textarea', true, 500],
        'relocation' => ['Rencana tempat tinggal setelah menikah', 'select', true, ['Tetap di kota saat ini', 'Bersedia pindah', 'Didiskusikan bersama']],
        'values' => ['Nilai yang penting bagi Anda', 'textarea', false, 500],
        'communication' => ['Gaya komunikasi', 'textarea', false, 300],
    ];

    foreach ($approved as $id => [$label, $kind, $required, $limitOrOptions]) {
        $field = $fields[$id];
        expect($field['label'])->toBe($label)
            ->and($field['kind'])->toBe($kind)
            ->and($field['required'])->toBe($required)
            ->and($field[$kind === 'select' ? 'options' : 'max_length'])->toBe($limitOrOptions);
    }
});

test('the CV schema defines 13 distinct fields and separates profile data from editable answers', function () {
    $schema = require __DIR__.'/../../config/taaruf_cv.php';
    $definitions = array_column($schema['sections'], 'fields');
    $identifiers = array_merge(...array_map('array_keys', $definitions));
    $fields = array_merge(...$definitions);
    $sourceById = array_map(static fn (array $field): string => $field['source'], $fields);

    expect($schema['sections'])->toHaveCount(6)
        ->and($identifiers)->toHaveCount(13)
        ->and(array_unique($identifiers))->toHaveCount(13)
        ->and(array_keys($sourceById, 'profile', true))->toBe(['displayName', 'city'])
        ->and(array_keys($sourceById, 'answer', true))->toHaveCount(11);
});

test('CV definitions contain only consistent questionnaire metadata', function () {
    $schema = require __DIR__.'/../../config/taaruf_cv.php';

    expect(array_keys($schema))->toBe(['sections']);

    foreach ($schema['sections'] as $section) {
        expect(array_diff_key($section, array_flip(['title', 'fields'])))->toBeEmpty();

        foreach ($section['fields'] as $field) {
            $isSelect = $field['kind'] === 'select';
            $detail = $isSelect ? 'options' : 'max_length';
            $keys = ['label', 'kind', 'source', 'required', $detail];

            expect($field)->toHaveKeys($keys)
                ->and(array_diff_key($field, array_flip([...$keys, 'hideable', 'other', 'min_length'])))->toBeEmpty();

            if ($isSelect) {
                $options = $field['options'];
                expect($options)->not->toBeEmpty()
                    ->and(array_is_list($options))->toBeTrue()
                    ->and(array_unique($options))->toBe($options);

                foreach ($options as $option) {
                    expect($option)->toBeString()->not->toBe('');
                }
            } else {
                expect($field['max_length'])->toBeInt()->toBeGreaterThan(0);
            }
        }
    }
});
