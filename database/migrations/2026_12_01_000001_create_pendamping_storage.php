<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pendamping_invitations', function (Blueprint $table) {
            $table->foreignId('participant_id')->constrained('users')->cascadeOnDelete();
            $table->primary('participant_id');
            $table->char('recipient_email_fingerprint', 64);
            $table->char('credential_digest', 64)->unique();
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('expires_at')->useCurrent();
        });

        Schema::create('pendamping_associations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('participant_id')->unique()->constrained('users')->restrictOnDelete();
            $table->foreignId('pendamping_id')->index()->constrained('users')->restrictOnDelete();
            $table->timestamp('accepted_at');
        });
    }

    public function down(): void
    {
        if (DB::table('pendamping_invitations')->exists() || DB::table('pendamping_associations')->exists()) {
            throw new RuntimeException('Cannot roll back pendamping storage while invitations or associations exist.');
        }

        Schema::drop('pendamping_associations');
        Schema::drop('pendamping_invitations');
    }
};
