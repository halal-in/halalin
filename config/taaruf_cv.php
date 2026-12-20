<?php

return [
    'sections' => [
        'dasar' => [
            'title' => 'Data dasar',
            'fields' => [
                'displayName' => [
                    'label' => 'Nama tampilan',
                    'kind' => 'text',
                    'source' => 'profile',
                    'required' => true,
                    'max_length' => 40,
                ],
                'city' => [
                    'label' => 'Kota domisili',
                    'kind' => 'text',
                    'source' => 'profile',
                    'required' => true,
                    'max_length' => 40,
                ],
                'maritalStatus' => [
                    'label' => 'Status perkawinan (dinyatakan)',
                    'kind' => 'select',
                    'source' => 'answer',
                    'required' => true,
                    'options' => ['Belum pernah menikah', 'Cerai hidup', 'Cerai mati'],
                ],
                'education' => [
                    'label' => 'Pendidikan terakhir',
                    'kind' => 'select',
                    'source' => 'answer',
                    'required' => true,
                    // Required to publish, but the owner may still hide it.
                    'hideable' => true,
                    'options' => ['SMA/sederajat', 'Diploma', 'Sarjana', 'Magister', 'Doktor', 'Lainnya'],
                    // Free text asked for one option. It shares education's audience.
                    'other' => ['id' => 'educationOther', 'when' => 'Lainnya', 'label' => 'Sebutkan pendidikan Anda', 'max_length' => 60, 'min_length' => 10],
                ],
                'occupation' => [
                    'label' => 'Pekerjaan / aktivitas',
                    'kind' => 'text',
                    'source' => 'answer',
                    'required' => true,
                    'hideable' => true,
                    'max_length' => 60,
                    'min_length' => 10,
                ],
            ],
        ],
        'tentang' => [
            'title' => 'Tentang saya',
            'fields' => [
                'about' => [
                    'label' => 'Perkenalan singkat',
                    'kind' => 'textarea',
                    'source' => 'answer',
                    'required' => true,
                    'max_length' => 600,
                    'min_length' => 50,
                ],
                'hobbies' => [
                    'label' => 'Kegiatan yang disukai',
                    'kind' => 'text',
                    'source' => 'answer',
                    'required' => false,
                    'max_length' => 120,
                    'min_length' => 20,
                ],
            ],
        ],
        'tujuan' => [
            'title' => 'Tujuan dan kesiapan menikah',
            'fields' => [
                'readiness' => [
                    'label' => 'Kesiapan menikah',
                    'kind' => 'textarea',
                    'source' => 'answer',
                    'required' => true,
                    'max_length' => 500,
                    'min_length' => 50,
                ],
                'timeline' => [
                    'label' => 'Perkiraan waktu',
                    'kind' => 'select',
                    'source' => 'answer',
                    'required' => false,
                    'options' => ['Dalam 6 bulan', '6–12 bulan', 'Lebih dari 12 bulan', 'Belum ditentukan'],
                ],
            ],
        ],
        'kriteria' => [
            'title' => 'Kriteria calon',
            'fields' => [
                'criteria' => [
                    'label' => 'Kriteria yang Anda harapkan',
                    'kind' => 'textarea',
                    'source' => 'answer',
                    'required' => true,
                    'max_length' => 500,
                    'min_length' => 50,
                ],
            ],
        ],
        'domisili' => [
            'title' => 'Rencana domisili',
            'fields' => [
                'relocation' => [
                    'label' => 'Rencana tempat tinggal setelah menikah',
                    'kind' => 'select',
                    'source' => 'answer',
                    'required' => true,
                    'options' => ['Tetap di kota saat ini', 'Bersedia pindah', 'Didiskusikan bersama'],
                ],
            ],
        ],
        'nilai' => [
            'title' => 'Nilai dan komunikasi',
            'fields' => [
                'values' => [
                    'label' => 'Nilai yang penting bagi Anda',
                    'kind' => 'textarea',
                    'source' => 'answer',
                    'required' => false,
                    'max_length' => 500,
                    'min_length' => 30,
                ],
                'communication' => [
                    'label' => 'Gaya komunikasi',
                    'kind' => 'textarea',
                    'source' => 'answer',
                    'required' => false,
                    'max_length' => 300,
                    'min_length' => 30,
                ],
            ],
        ],
    ],
];
