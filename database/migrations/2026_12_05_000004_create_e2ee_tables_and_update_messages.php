<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_e2ee_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->json('public_key_jwk');
            $table->char('key_fingerprint', 64);
            $table->timestamp('rotated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('chat_room_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('room_id')->constrained('chat_rooms')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('key_version')->default(1);
            $table->text('encrypted_room_key');
            $table->timestamp('authorized_from');
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();

            $table->unique(['room_id', 'user_id', 'key_version']);
        });

        Schema::table('messages', function (Blueprint $table) {
            if (! Schema::hasColumn('messages', 'is_encrypted')) {
                $table->boolean('is_encrypted')->default(false);
            }
            if (! Schema::hasColumn('messages', 'iv')) {
                $table->string('iv', 64)->nullable();
            }
            if (! Schema::hasColumn('messages', 'key_version')) {
                $table->unsignedInteger('key_version')->default(1);
            }
            if (! Schema::hasColumn('messages', 'ciphertext_sha256')) {
                $table->char('ciphertext_sha256', 64)->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            $columns = array_values(array_filter([
                'is_encrypted',
                'iv',
                'key_version',
                'ciphertext_sha256',
            ], fn (string $col) => Schema::hasColumn('messages', $col)));

            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });

        Schema::dropIfExists('chat_room_keys');
        Schema::dropIfExists('user_e2ee_keys');
    }
};
