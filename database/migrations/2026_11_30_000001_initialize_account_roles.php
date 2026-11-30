<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $duplicates = DB::table('roles')
            ->select('name')
            ->groupBy('name')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($duplicates) {
            throw new RuntimeException('Duplicate role names must be resolved before initializing account roles.');
        }

        $missingRoles = [];

        foreach (['user', 'wali'] as $name) {
            $matches = DB::table('roles')->whereRaw('LOWER(name) = ?', [$name])->pluck('name')->all();

            if ($matches === []) {
                $missingRoles[] = ['name' => $name, 'created_at' => now(), 'updated_at' => now()];
            } elseif ($matches !== [$name]) {
                throw new RuntimeException("Ambiguous or noncanonical account role name: {$name}.");
            }
        }

        Schema::table('roles', function (Blueprint $table) {
            $table->unique('name');
        });

        if ($missingRoles !== []) {
            DB::table('roles')->insert($missingRoles);
        }
    }

    public function down(): void
    {
        // Keep provisioned roles because accounts may reference them.
        Schema::table('roles', function (Blueprint $table) {
            $table->dropUnique(['name']);
        });
    }
};
