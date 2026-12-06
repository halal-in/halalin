<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel Moderator: role cards (label, tier, description, scope) and which roles may
 * sign in to the moderator panel. See docs/database/2026-12-06-migration-panel-moderator.md.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('roles', function (Blueprint $table) {
            $table->string('label')->nullable()->after('name');
            $table->string('tier')->nullable()->after('label');
            $table->text('description')->nullable()->after('tier');
            $table->string('scope')->nullable()->after('description');
            $table->boolean('is_moderator')->default(false)->after('scope');
        });
    }

    public function down(): void
    {
        Schema::table('roles', function (Blueprint $table) {
            $table->dropColumn(['label', 'tier', 'description', 'scope', 'is_moderator']);
        });
    }
};
