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
        Schema::table('chat_rooms', function (Blueprint $table) {
            $table->unique('interest_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // MySQL membuang index FK bawaan saat unique index dibuat, sedangkan
        // FK tetap butuh index. Pulihkan dulu sebelum unique index dihapus.
        $needsForeignIndex = in_array(Schema::getConnection()->getDriverName(), ['mysql', 'mariadb'], true)
            && ! Schema::hasIndex('chat_rooms', 'chat_rooms_interest_id_foreign');

        if ($needsForeignIndex) {
            Schema::table('chat_rooms', function (Blueprint $table) {
                $table->index('interest_id', 'chat_rooms_interest_id_foreign');
            });
        }

        Schema::table('chat_rooms', function (Blueprint $table) {
            $table->dropUnique(['interest_id']);
        });
    }
};
