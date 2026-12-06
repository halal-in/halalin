<?php

use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => $this->withoutVite());

function dashboardPage()
{
    return test()->withSession(['admin_logged_in' => true, 'admin_name' => 'Sari Hidayah'])
        ->get(route('admin.dashboard'));
}

test('dashboard sends the four stat cards in order', function () {
    dashboardPage()->assertInertia(fn (Assert $page) => $page
        ->component('admin/dashboard')
        ->has('stats', 4)
        ->where('stats.0.label', 'Pendaftar Baru')
        ->where('stats.1.label', 'KYC Pending')
        ->where('stats.2.label', 'Laporan')
        ->where('stats.3.label', "Ta'aruf Aktif"));
});

test('dashboard sends growth data for the three ranges', function () {
    dashboardPage()->assertInertia(fn (Assert $page) => $page
        ->has('growth.ranges', 3)
        ->has('growth.ranges.0', fn (Assert $range) => $range
            ->hasAll(['key', 'label', 'labels', 'ikhwan', 'akhwat', 'totals', 'average'])));
});

test('dashboard sends the four ta\'aruf stages', function () {
    dashboardPage()->assertInertia(fn (Assert $page) => $page
        ->has('taarufStages', 4)
        ->where('taarufStages.0.label', 'Pengajuan & Tukar Biodata')
        ->where('taarufStages.3.label', 'Khitbah / Menuju Akad'));
});

test('dashboard sends recent activity and pending requests', function () {
    dashboardPage()->assertInertia(fn (Assert $page) => $page
        ->has('activities', 4)
        ->has('kycRequests', 2)
        ->has('reportRequests', 1));
});

test('the moderator identity and sidebar badges are shared with every admin page', function () {
    dashboardPage()->assertInertia(fn (Assert $page) => $page
        ->where('admin.name', 'Sari Hidayah')
        ->where('admin.role', 'Ustazah / Moderator')
        ->where('admin.badges.kyc', 12)
        ->where('admin.badges.reports', 5));
});
