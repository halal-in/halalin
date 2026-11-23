<?php

beforeEach(fn () => $this->withoutVite());

test('guests are redirected from the admin dashboard to the admin login', function () {
    $this->get(route('admin.dashboard'))->assertRedirect(route('admin.login'));
});

test('bare /admin redirects to the dashboard', function () {
    $this->get('/admin')->assertRedirect(route('admin.dashboard'));
});

test('the admin login page renders', function () {
    $this->get(route('admin.login'))
        ->assertOk()
        ->assertSee('Masuk');
});

test('correct credentials log the moderator in', function () {
    $this->post(route('admin.login.attempt'), [
        'email' => 'moderator@halal.in',
        'password' => 'password',
    ])->assertRedirect(route('admin.dashboard'));

    expect(session('admin_logged_in'))->toBeTrue();
});

test('email matching ignores case and surrounding spaces', function () {
    $this->post(route('admin.login.attempt'), [
        'email' => '  Moderator@Halal.in ',
        'password' => 'password',
    ])->assertRedirect(route('admin.dashboard'));
});

test('wrong credentials return with an error and keep the email only', function () {
    $this->from(route('admin.login'))
        ->post(route('admin.login.attempt'), [
            'email' => 'moderator@halal.in',
            'password' => 'salah',
        ])
        ->assertRedirect(route('admin.login'))
        ->assertSessionHasErrors('email')
        ->assertSessionHasInput('email', 'moderator@halal.in')
        ->assertSessionMissing('_old_input.password');

    expect(session('admin_logged_in'))->toBeNull();
});

test('a logged-in moderator can see the dashboard', function () {
    $this->withSession(['admin_logged_in' => true, 'admin_name' => 'Moderator'])
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertSee('Dashboard')
        ->assertSee('Verifikasi KYC');
});

test('a logged-in moderator visiting login is sent to the dashboard', function () {
    $this->withSession(['admin_logged_in' => true])
        ->get(route('admin.login'))
        ->assertRedirect(route('admin.dashboard'));
});

test('logout clears the admin session', function () {
    $this->withSession(['admin_logged_in' => true])
        ->post(route('admin.logout'))
        ->assertRedirect(route('admin.login'));

    expect(session('admin_logged_in'))->toBeNull();
});

test('logout via GET is not allowed', function () {
    $this->get('/admin/logout')->assertStatus(405);
});

test('the login page posts to the login route with csrf protection', function () {
    $this->get(route('admin.login'))
        ->assertSee('action="'.route('admin.login.attempt').'"', false)
        ->assertSee('name="_token"', false)
        ->assertSee('Panel Moderator');
});

test('the dashboard shows the moderator sidebar and a logout form', function () {
    $this->withSession(['admin_logged_in' => true, 'admin_name' => 'Moderator'])
        ->get(route('admin.dashboard'))
        ->assertSeeInOrder([
            'Dashboard', 'Manajemen Pengguna', 'Verifikasi KYC',
            'Laporan Pengguna', 'Hak Akses &amp; Keamanan', 'Pengaturan', 'Keluar',
        ], false)
        ->assertSee('action="'.route('admin.logout').'"', false);
});
