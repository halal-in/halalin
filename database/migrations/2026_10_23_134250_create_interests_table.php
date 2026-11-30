<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('interests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sender_id')->constrained('users');
            $table->foreignId('receiver_id')->constrained('users');
            $table->enum('status', ['JEDA', 'LANJUT', 'BERHENTI']);
            $table->tinyInteger('current_stage')->default(1); // 1, 2, 3, 4
            $table->timestamp('sender_approved_at')->nullable();
            $table->timestamp('receiver_approved_at')->nullable();
            $table->timestamp('sender_guardian_approved_at')->nullable();
            $table->timestamp('receiver_guardian_approved_at')->nullable();
            $table->timestamp('serious_proposed_at')->nullable();
            $table->text('end_reason')->default("");
            
            // persetujuan tahap 4 (4 pihak)
            $table->timestamp('stage4_sender_approved_at')->nullable();
            $table->timestamp('stage4_receiver_approved_at')->nullable();
            $table->timestamp('stage4_sender_guardian_approved_at')->nullable();
            $table->timestamp('stage4_receiver_guardian_approved_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('interests');
    }
};
