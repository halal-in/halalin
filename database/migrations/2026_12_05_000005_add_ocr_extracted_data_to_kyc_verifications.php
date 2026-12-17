<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            if (! Schema::hasColumn('kyc_verifications', 'ocr_extracted_data')) {
                $table->json('ocr_extracted_data')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            if (Schema::hasColumn('kyc_verifications', 'ocr_extracted_data')) {
                $table->dropColumn('ocr_extracted_data');
            }
        });
    }
};
