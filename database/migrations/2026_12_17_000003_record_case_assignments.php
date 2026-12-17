<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('interests', function (Blueprint $table) {
            // Preserve approval provenance after the live association is deleted.
            $table->unsignedBigInteger('sender_assignment_id')->nullable()->index();
            $table->unsignedBigInteger('receiver_assignment_id')->nullable()->index();
        });
    }

    public function down(): void
    {
        if (DB::table('interests')->whereNotNull('sender_assignment_id')->orWhereNotNull('receiver_assignment_id')->exists()) {
            throw new RuntimeException('Cannot remove assignment history from existing cases.');
        }

        Schema::table('interests', function (Blueprint $table) {
            $table->dropIndex(['sender_assignment_id']);
            $table->dropIndex(['receiver_assignment_id']);
            $table->dropColumn(['sender_assignment_id', 'receiver_assignment_id']);
        });
    }
};
