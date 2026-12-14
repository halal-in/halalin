<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cv_publications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('snapshot')->nullable();
            $table->json('desired_visibility');
            $table->json('visibility_restrictions');
            $table->unsignedBigInteger('publication_version')->default(0);
            $table->timestamp('published_at')->nullable();
            $table->timestamp('withdrawn_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        if (Schema::hasTable('cv_publications') && DB::table('cv_publications')->exists()) {
            throw new RuntimeException('The CV publications table contains publication or visibility state. Preserve that data before rollback.');
        }

        Schema::dropIfExists('cv_publications');
    }
};
