<?php

use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => $this->withoutVite());

function asAdmin()
{
    return test()->withSession(['admin_logged_in' => true, 'admin_name' => 'Sari Hidayah']);
}

test('guests are sent to the login page from every admin page', function (string $route) {
    $this->get(route($route))->assertRedirect(route('admin.login'));
})->with(['admin.users', 'admin.kyc', 'admin.reports', 'admin.access']);

test('user management sends six stats and the user directory', function () {
    asAdmin()->get(route('admin.users'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/users')
            ->has('stats', 6)
            ->where('stats.0.label', 'Total Terdaftar')
            ->has('users', 6)
            ->has('users.0', fn (Assert $user) => $user
                ->hasAll(['id', 'name', 'gender', 'age', 'city', 'kyc', 'wali', 'account', 'taaruf', 'registered', 'lastSeen', 'note', 'action']))
            ->where('totalUsers', 1842));
});

test('kyc verification sends the applicant queue with documents', function () {
    asAdmin()->get(route('admin.kyc'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kyc')
            ->has('applicants', 12)
            ->has('applicants.0', fn (Assert $a) => $a
                ->hasAll(['id', 'name', 'nik', 'gender', 'age', 'city', 'submitted', 'priority', 'tag', 'email', 'phone', 'wali', 'ktp', 'selfie', 'checklist', 'audit']))
            ->has('applicants.0.checklist', 4)
            ->missing('tabCounts'));
});

test('kyc tab counts can be derived from the queue itself', function () {
    asAdmin()->get(route('admin.kyc'))
        ->assertInertia(function (Assert $page) {
            $applicants = collect($page->toArray()['props']['applicants']);

            expect($applicants->where('priority', true))->toHaveCount(4)
                ->and($applicants->where('gender', 'ikhwan'))->toHaveCount(7)
                ->and($applicants->where('gender', 'akhwat'))->toHaveCount(5);
        });
});

test('user reports are sent most urgent first', function () {
    asAdmin()->get(route('admin.reports'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/reports')
            ->has('stats', 4)
            ->has('tickets', 5)
            ->where('tickets.0.urgency', 'kritis')
            ->where('tickets.4.urgency', 'rendah')
            ->has('tickets.0', fn (Assert $t) => $t
                ->hasAll(['id', 'title', 'urgency', 'status', 'time', 'category', 'room', 'reporter', 'reported', 'chronology', 'transcript', 'sla', 'companion', 'attachment'])));
});

test('access control sends roles, the permission matrix and security settings', function () {
    asAdmin()->get(route('admin.access'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/access')
            ->has('roles', 4)
            ->where('roles.0.key', 'super_admin')
            ->has('permissions', 8)
            ->has('permissions.0', fn (Assert $p) => $p
                ->hasAll(['key', 'label', 'description', 'grants']))
            ->has('securitySettings', 4)
            ->has('auditTrail', 3));
});
