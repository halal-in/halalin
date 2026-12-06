<?php

use App\Rules\NoContactInfo;
use Illuminate\Support\Facades\Validator;

$validate = fn (mixed $value) => Validator::make(
    ['end_reason' => $value],
    ['end_reason' => ['nullable', 'string', new NoContactInfo]],
    [],
    ['end_reason' => 'alasan'],
);

test('contact info is rejected', function (string $value) use ($validate) {
    $validator = $validate($value);

    expect($validator->fails())->toBeTrue()
        ->and($validator->errors()->first('end_reason'))
        ->toBe('Demi menjaga adab ta\'aruf, alasan tidak boleh memuat email, nomor telepon, atau tautan kontak.');
})->with([
    'email' => 'Hubungi saya di nabila.sari@gmail.com ya',
    'email [at] [dot]' => 'nabila [at] gmail [dot] com',
    'email (at)' => 'nabila (at) gmail',
    'email huruf besar {AT}' => 'NABILA {AT} yahoo',
    'telepon 08' => 'Nomor saya 081234567890',
    'telepon +62 dengan spasi' => '+62 812 3456 7890',
    'telepon 62 dengan strip' => '62-812-3456-789',
    'telepon dengan titik dan kurung' => '(0812) 345.678',
    'tepat 9 digit' => '123 456 789',
    'wa.me' => 'Langsung saja ke wa.me/6281234567890',
    'wa.me tanpa nomor' => 'cek WA.me/nabila',
    't.me' => 'Telegram saya t.me/nabila',
    'api.whatsapp.com' => 'https://api.whatsapp.com/send?phone=x',
]);

test('ordinary text passes', function (?string $value) use ($validate) {
    expect($validate($value)->passes())->toBeTrue();
})->with([
    'null' => null,
    'kosong' => '',
    'tahun' => 'Insya Allah menikah tahun 2026.',
    'umur' => 'Saya merasa umur 25 belum siap.',
    'anak ke' => 'Saya anak ke-3 dari 5 bersaudara.',
    'tanggal 8 digit' => 'Keluarga ada acara 12-12-2026.',
    'tepat 8 digit' => '1234 5678',
    'angka terpisah kata' => 'Lahir 1998, pindah 2010, lulus 2020.',
    'kata at biasa' => 'Kami bertemu at the masjid.',
    'tanpa kontak' => 'Mohon maaf, belum ada kecocokan visi keluarga.',
]);
