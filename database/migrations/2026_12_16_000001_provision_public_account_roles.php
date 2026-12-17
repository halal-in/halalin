<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            foreach (['guardian', 'candidate'] as $name) {
                $existing = DB::table('roles')->whereRaw('LOWER(name) = ?', [$name])->pluck('name')->all();

                if ($existing === []) {
                    DB::table('roles')->insert(['name' => $name, 'created_at' => now(), 'updated_at' => now()]);
                } elseif ($existing !== [$name]) {
                    throw new RuntimeException("Ambiguous or noncanonical account role name: {$name}.");
                }
            }
        });
    }

    public function down(): void
    {
        // These roles may predate this migration or already have accounts.
    }
};
