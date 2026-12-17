<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('user_photos')) {
            Schema::create('user_photos', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->text('storage_path');
                $table->string('mime_type', 64);
                $table->boolean('is_primary')->default(true);
                $table->timestamp('replaced_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'replaced_at']);
            });
        } else {
            Schema::table('user_photos', function (Blueprint $table) {
                if (Schema::hasColumn('user_photos', 'photo_url')) {
                    $table->text('photo_url')->nullable()->change();
                }
                if (! Schema::hasColumn('user_photos', 'storage_path')) {
                    $table->text('storage_path')->nullable();
                }
                if (! Schema::hasColumn('user_photos', 'mime_type')) {
                    $table->string('mime_type', 64)->default('image/jpeg');
                }
                if (! Schema::hasColumn('user_photos', 'is_primary')) {
                    $table->boolean('is_primary')->default(true);
                }
                if (! Schema::hasColumn('user_photos', 'replaced_at')) {
                    $table->timestamp('replaced_at')->nullable();
                }
            });
        }

        if (! Schema::hasTable('photo_access_grants')) {
            Schema::create('photo_access_grants', function (Blueprint $table) {
                $table->id();
                $table->foreignId('photo_id')->constrained('user_photos')->cascadeOnDelete();
                $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('recipient_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('interest_id')->constrained('interests')->cascadeOnDelete();
                $table->enum('status', ['pending_pendamping', 'active', 'revoked'])->default('pending_pendamping');
                $table->foreignId('confirmed_by_pendamping_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('confirmed_at')->nullable();
                $table->timestamp('revoked_at')->nullable();
                $table->string('revoked_reason', 32)->nullable();
                $table->timestamps();

                $table->index(['owner_id', 'recipient_id', 'status']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('photo_access_grants');

        if (Schema::hasTable('user_photos') && Schema::hasColumn('user_photos', 'photo_url')) {
            Schema::table('user_photos', function (Blueprint $table) {
                $columns = array_values(array_filter([
                    'storage_path',
                    'mime_type',
                    'is_primary',
                    'replaced_at',
                ], fn (string $col) => Schema::hasColumn('user_photos', $col)));

                if ($columns !== []) {
                    $table->dropColumn($columns);
                }
            });
        } else {
            Schema::dropIfExists('user_photos');
        }
    }
};
