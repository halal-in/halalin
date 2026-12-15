<?php

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\AdminPanelSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->seed(AdminPanelSeeder::class);
});

function grantsOf(string $role): array
{
    return Role::where('name', $role)->first()->permissions()->pluck('permission')->sort()->values()->all();
}

test('roles, matrix and audit trail come from the database', function () {
    actingAsModerator();

    $this->get(route('admin.access'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/access')
        ->has('roles', 4)
        ->where('roles.0.key', 'super_admin')
        ->where('roles.2.key', 'reviewer_kyc')
        ->where('roles.2.accounts', 1)
        ->has('permissions', 8)
        ->where('permissions.1.key', 'kyc_view')
        ->where('permissions.1.grants', ['super_admin', 'reviewer_kyc'])
        ->has('securitySettings', 4)
        ->has('auditTrail', 3));
});

test('saving the matrix replaces the role permissions and is logged', function () {
    $mod = actingAsModerator();

    $this->put(route('admin.access.matrix'), ['grants' => [
        'ustaz' => ['dashboard', 'reports'],
        'reviewer_kyc' => ['dashboard', 'kyc_view', 'kyc_decide'],
        'tim_aduan' => ['dashboard', 'reports', 'sanctions'],
    ]])->assertRedirect();

    expect(grantsOf('ustaz'))->toBe(['dashboard', 'reports'])
        ->and(AuditLog::where('action', 'role.matrix_updated')->where('actor_id', $mod->id)->exists())->toBeTrue();
});

test('super admin keeps every permission whatever the request says', function () {
    actingAsModerator();

    $this->put(route('admin.access.matrix'), ['grants' => ['super_admin' => []]])->assertRedirect();

    expect(grantsOf('super_admin'))->toBe([])
        ->and(makeModerator('super_admin')->hasAdminPermission('rbac'))->toBeTrue();
});

test('unknown permissions or non-moderator roles are rejected', function () {
    actingAsModerator();

    $this->put(route('admin.access.matrix'), ['grants' => ['ustaz' => ['hapus_semua']]])->assertSessionHasErrors();
    $this->put(route('admin.access.matrix'), ['grants' => ['user' => ['dashboard']]])->assertSessionHasErrors();

    expect(grantsOf('ustaz'))->toBe(['chat_companion', 'dashboard', 'nadhor']);
});

test('a non super admin cannot remove rbac from their own role', function () {
    Role::where('name', 'tim_aduan')->first()->permissions()->create(['permission' => 'rbac']);
    $this->actingAs(User::where('email', 'lina@zawjan.id')->first(), 'admin');

    $this->put(route('admin.access.matrix'), ['grants' => ['tim_aduan' => ['dashboard', 'reports']]])
        ->assertSessionHasErrors('grants');

    expect(grantsOf('tim_aduan'))->toContain('rbac');
});

test('the matrix needs the rbac permission', function () {
    actingAsModerator('ustaz', ['dashboard']);

    $this->put(route('admin.access.matrix'), ['grants' => []])->assertForbidden();
});
