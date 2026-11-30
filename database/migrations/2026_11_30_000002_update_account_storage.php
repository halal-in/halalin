<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->changeUsers(function (Blueprint $table) {
            $table->date('date_of_birth')->nullable();
            $table->char('age', 2)->nullable()->change();
            $table->char('phone_number', 15)->nullable()->change();
            $table->text('location')->nullable()->change();
            $table->boolean('is_verified')->default(false)->change();
        });
    }

    public function down(): void
    {
        if (DB::table('users')->whereNotNull('date_of_birth')
            ->orWhereNull('age')->orWhereNull('phone_number')->orWhereNull('location')
            ->exists()) {
            throw new RuntimeException('Cannot roll back account storage with recorded birth dates or missing legacy account fields.');
        }

        $this->changeUsers(function (Blueprint $table) {
            $table->dropColumn('date_of_birth');
            $table->char('age', 2)->change();
            $table->char('phone_number', 15)->change();
            $table->text('location')->change();
            $table->boolean('is_verified')->change();
        });
    }

    private function changeUsers(Closure $change): void
    {
        if (DB::connection()->getDriverName() !== 'sqlite') {
            Schema::table('users', $change);

            return;
        }

        if (DB::transactionLevel() !== 0) {
            throw new RuntimeException('SQLite account storage migration must run outside an existing transaction.');
        }

        // SQLite rebuilds users for column changes. Disable foreign keys before the
        // transaction so dropping the old table cannot cascade into linked records.
        Schema::withoutForeignKeyConstraints(fn () => DB::transaction(fn () => Schema::table('users', $change)));
    }
};
