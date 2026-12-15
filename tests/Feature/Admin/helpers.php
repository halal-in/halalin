<?php

use App\Models\Role;
use App\Models\User;

/*
| Shared helpers for the moderator panel tests (required by each Admin test file).
*/

/**
 * Create a moderator account. Pass $permissions to replace the role's matrix entries.
 *
 * @param  list<string>|null  $permissions
 */
function makeModerator(string $role = 'super_admin', ?array $permissions = null, array $attrs = []): User
{
    $user = User::factory()->moderator($role)->create($attrs);

    if ($permissions !== null) {
        $roleModel = Role::where('name', $role)->first();
        $roleModel->permissions()->delete();
        foreach ($permissions as $permission) {
            $roleModel->permissions()->create(['permission' => $permission]);
        }
    }

    return $user->fresh();
}

function actingAsModerator(string $role = 'super_admin', ?array $permissions = null): User
{
    $user = makeModerator($role, $permissions);
    test()->actingAs($user, 'admin');

    return $user;
}

function makeParticipant(array $attrs = []): User
{
    return User::factory()->participant()->create($attrs);
}
