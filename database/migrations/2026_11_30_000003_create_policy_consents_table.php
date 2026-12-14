<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('policy_consents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('policy_identifier', 100);
            $table->string('policy_version', 50);
            $table->timestamp('accepted_at');
            $table->unique(['user_id', 'policy_identifier', 'policy_version']);
        });
    }

    public function down(): void
    {
        if (DB::table('policy_consents')->exists()) {
            throw new RuntimeException('Cannot roll back policy consent storage while consent records exist.');
        }

        Schema::drop('policy_consents');
    }
};
