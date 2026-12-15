<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel Moderator: sanction state (FR-14, FR-18). Gender uses the existing users.gender (male/female).
 * See docs/database/2026-12-06-migration-panel-moderator.md.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('suspended_until')->nullable()->after('is_blocked');
            $table->unsignedTinyInteger('warning_count')->default(0)->after('suspended_until');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['suspended_until', 'warning_count']);
        });
    }
};
