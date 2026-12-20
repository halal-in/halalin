<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->string('test_gender', 6)->nullable();
        });
    }

    public function down(): void
    {
        // Never turn synthetic submissions into ordinary KYC records on rollback.
        if (Illuminate\Support\Facades\DB::table('kyc_verifications')->whereNotNull('test_gender')->exists()) {
            throw new RuntimeException('Remove synthetic KYC submissions before rolling back.');
        }

        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->dropColumn('test_gender');
        });
    }
};
