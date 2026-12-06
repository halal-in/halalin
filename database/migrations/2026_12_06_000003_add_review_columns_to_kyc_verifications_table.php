<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel Moderator: manual KYC review state (FR-03, FR-17).
 * See docs/database/2026-12-06-migration-panel-moderator.md.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->enum('status', ['pending', 'approved', 'rejected', 'reupload'])->default('pending')->after('selfie_photo_url');
            $table->boolean('is_priority')->default(false)->after('status');
            $table->unsignedTinyInteger('ocr_score')->nullable()->after('is_priority');
            $table->unsignedTinyInteger('liveness_score')->nullable()->after('ocr_score');
            $table->unsignedTinyInteger('face_match_score')->nullable()->after('liveness_score');
            $table->json('checklist')->nullable()->after('face_match_score');
            $table->text('review_note')->nullable()->after('checklist');
            $table->foreignId('reviewed_by')->nullable()->after('review_note')->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->dropIndex(['status']);
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropColumn(['status', 'is_priority', 'ocr_score', 'liveness_score', 'face_match_score', 'checklist', 'review_note', 'reviewed_at']);
        });
    }
};
