<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('interests', function (Blueprint $table) {
            $table->text('message')->nullable();
            $table->timestamp('response_expires_at')->nullable();
            $table->string('end_type', 20)->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamp('sender_guardian_chat_approved_at')->nullable();
            $table->timestamp('receiver_guardian_chat_approved_at')->nullable();
        });

        // Di SQLite, menambah FK lewat Blueprint membangun ulang tabel dan
        // menghilangkan CHECK enum `status`, jadi FK ditulis inline.
        if ($this->isSqlite()) {
            DB::statement('alter table "interests" add column "ended_by" integer references "users"("id") on delete set null');

            return;
        }

        Schema::table('interests', function (Blueprint $table) {
            $table->foreignId('ended_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if ($this->isSqlite()) {
            DB::statement('alter table "interests" drop column "ended_by"');
        } else {
            Schema::table('interests', function (Blueprint $table) {
                $table->dropConstrainedForeignId('ended_by');
            });
        }

        Schema::table('interests', function (Blueprint $table) {
            $table->dropColumn([
                'message',
                'response_expires_at',
                'end_type',
                'ended_at',
                'sender_guardian_chat_approved_at',
                'receiver_guardian_chat_approved_at',
            ]);
        });
    }

    private function isSqlite(): bool
    {
        return Schema::getConnection()->getDriverName() === 'sqlite';
    }
};
