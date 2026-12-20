<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'label', 'tier', 'description', 'scope', 'is_moderator'])]
class Role extends Model
{
    protected function casts(): array
    {
        return ['is_moderator' => 'boolean'];
    }

    public function users()
    {
        return $this->hasMany(User::class, 'role_id');
    }

    /** Moderator panel permissions (see config/admin.php). */
    public function permissions(): HasMany
    {
        return $this->hasMany(RolePermission::class);
    }
}
