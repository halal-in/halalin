<?php

beforeEach(fn () => $this->withoutVite());

function asModerator()
{
    return test()->withSession(['admin_logged_in' => true, 'admin_name' => 'Moderator']);
}

test('dashboard greets the moderator and shows the four stat cards', function () {
    asModerator()->get(route('admin.dashboard'))
        ->assertSee('Assalamu\'alaikum, Moderator', false)
        ->assertSeeInOrder(['Antrean KYC', 'Laporan Terbuka', 'Pengguna Aktif', 'Ta\'aruf Berjalan'], false);
});

test('dashboard lists the KYC queue with approve and reject actions', function () {
    asModerator()->get(route('admin.dashboard'))
        ->assertSee('Antrean Verifikasi KYC')
        ->assertSee('Setuju')
        ->assertSee('Tolak');
});

test('urgent reports are ordered from most to least urgent', function () {
    asModerator()->get(route('admin.dashboard'))
        ->assertSee('Laporan Prioritas')
        ->assertSeeInOrder(['Kritis', 'Tinggi', 'Sedang']);
});

test('dashboard shows moderator capacity and the activity log', function () {
    asModerator()->get(route('admin.dashboard'))
        ->assertSee('Kapasitas Moderasi Hari Ini')
        ->assertSee('Aktivitas Terbaru');
});

test('the dashboard item is marked as the current page in the sidebar', function () {
    asModerator()->get(route('admin.dashboard'))
        ->assertSee('aria-current="page"', false);
});
