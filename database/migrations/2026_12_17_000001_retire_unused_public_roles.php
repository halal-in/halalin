<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('roles')
            ->whereIn('name', ['user', 'wali'])
            ->whereNotIn('id', DB::table('users')->select('role_id'))
            ->whereNotIn('id', DB::table('role_permissions')->select('role_id'))
            ->delete();
    }

    public function down(): void
    {
        // Deleted IDs cannot be reconstructed. Never reassign existing accounts.
    }
};
