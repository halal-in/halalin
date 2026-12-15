<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel Moderator: ta'aruf stage for the dashboard's "Chart Aktivitas Ta'aruf".
 * See docs/database/2026-12-06-migration-panel-moderator.md.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('interests', function (Blueprint $table) {
            $table->enum('stage', ['biodata', 'tanya_jawab', 'nadhor', 'khitbah', 'akad'])->nullable()->after('status');
            $table->timestamp('akad_at')->nullable()->after('stage');
        });
    }

    public function down(): void
    {
        Schema::table('interests', function (Blueprint $table) {
            $table->dropColumn(['stage', 'akad_at']);
        });
    }
};
