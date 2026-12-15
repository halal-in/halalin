<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel Moderator: report triage and sanctions (FR-15, FR-18).
 * See docs/database/2026-12-06-migration-panel-moderator.md.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_reports', function (Blueprint $table) {
            $table->string('category')->nullable()->after('reason');
            $table->enum('urgency', ['kritis', 'tinggi', 'sedang', 'rendah'])->default('sedang')->after('category');
            $table->enum('status', ['open', 'investigation', 'escalated', 'resolved', 'dismissed'])->default('open')->after('urgency');
            $table->foreignId('chat_room_id')->nullable()->after('status')->constrained('chat_rooms')->nullOnDelete();
            $table->text('evidence_url')->nullable()->after('chat_room_id');
            $table->enum('sanction', ['warning', 'suspend', 'ban'])->nullable()->after('evidence_url');
            $table->unsignedSmallInteger('sanction_days')->nullable()->after('sanction');
            $table->text('resolution_note')->nullable()->after('sanction_days');
            $table->foreignId('handled_by')->nullable()->after('resolution_note')->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable()->after('handled_by');
            $table->index(['status', 'urgency']);
        });
    }

    public function down(): void
    {
        Schema::table('user_reports', function (Blueprint $table) {
            $table->dropIndex(['status', 'urgency']);
            $table->dropConstrainedForeignId('chat_room_id');
            $table->dropConstrainedForeignId('handled_by');
            $table->dropColumn(['category', 'urgency', 'status', 'evidence_url', 'sanction', 'sanction_days', 'resolution_note', 'resolved_at']);
        });
    }
};
