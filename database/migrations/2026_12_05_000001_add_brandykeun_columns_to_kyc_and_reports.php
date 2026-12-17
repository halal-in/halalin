<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            if (! Schema::hasColumn('kyc_verifications', 'nik_hash')) {
                $table->char('nik_hash', 64)->nullable()->unique();
            }
            if (! Schema::hasColumn('kyc_verifications', 'verification_method')) {
                $table->string('verification_method', 16)->nullable();
            }
            if (! Schema::hasColumn('kyc_verifications', 'blur_score_ktp')) {
                $table->float('blur_score_ktp')->nullable();
            }
            if (! Schema::hasColumn('kyc_verifications', 'blur_score_selfie')) {
                $table->float('blur_score_selfie')->nullable();
            }
            if (! Schema::hasColumn('kyc_verifications', 'auto_check_notes')) {
                $table->json('auto_check_notes')->nullable();
            }
            if (! Schema::hasColumn('kyc_verifications', 'watermarked_at')) {
                $table->timestamp('watermarked_at')->nullable();
            }
        });

        Schema::table('user_reports', function (Blueprint $table) {
            if (! Schema::hasColumn('user_reports', 'other_reason')) {
                $table->string('other_reason', 100)->nullable();
            }
            if (! Schema::hasColumn('user_reports', 'evidence_messages')) {
                $table->json('evidence_messages')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            if (Schema::hasColumn('kyc_verifications', 'nik_hash')) {
                $table->dropUnique(['nik_hash']);
            }
            $columns = array_values(array_filter([
                'nik_hash',
                'verification_method',
                'blur_score_ktp',
                'blur_score_selfie',
                'auto_check_notes',
                'watermarked_at',
            ], fn (string $col) => Schema::hasColumn('kyc_verifications', $col)));

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('user_reports', function (Blueprint $table) {
            $columns = array_values(array_filter([
                'other_reason',
                'evidence_messages',
            ], fn (string $col) => Schema::hasColumn('user_reports', $col)));

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
