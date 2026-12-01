<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cv_drafts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('answers');
            $table->unsignedInteger('lock_version');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cv_drafts');
    }
};
