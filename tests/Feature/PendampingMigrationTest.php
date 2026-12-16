<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

class PendampingMigrationTest extends TestCase
{
    private const STORAGE = '2026_12_01_000001_create_pendamping_storage.php';

    private const DIVERGENT_MIGRATIONS = [
        '2026_10_23_124104_create_guardians_table.php',
        '2026_10_23_134250_create_interests_table.php',
        '2026_10_23_144753_create_chat_rooms_table.php',
        '2026_10_23_145118_create_messages_table.php',
    ];

    #[DataProvider('legacyShapes')]
    public function test_upgrade_preserves_populated_legacy_tables(bool $upstreamShape): void
    {
        $this->migrateFoundation($upstreamShape);
        $this->seedLegacyCase($upstreamShape);
        $legacyBefore = $this->legacyRows();

        $this->assertSame('', collect(DB::select('PRAGMA database_list'))->firstWhere('name', 'main')->file);
        $this->assertSame($upstreamShape, Schema::hasColumn('guardians', 'ward_user_id'));
        $this->assertSame(! $upstreamShape, Schema::hasColumn('chat_rooms', 'guardian_id'));
        $this->assertFalse(Schema::hasTable('pendamping_invitations'));
        $this->assertFalse(Schema::hasTable('pendamping_associations'));

        $this->assertSame(0, $this->runStorageMigration('migrate'), Artisan::output());
        $this->assertDatabaseCount('pendamping_invitations', 0);
        $this->assertDatabaseCount('pendamping_associations', 0);
        $this->assertSame($legacyBefore, $this->legacyRows());
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));

        $this->assertSame(0, $this->runStorageMigration('migrate:rollback'), Artisan::output());
        $this->assertFalse(Schema::hasTable('pendamping_invitations'));
        $this->assertFalse(Schema::hasTable('pendamping_associations'));
        $this->assertSame($legacyBefore, $this->legacyRows());
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));
    }

    #[DataProvider('populatedTables')]
    public function test_rollback_refuses_to_drop_either_table_if_one_has_rows(string $populatedTable): void
    {
        $this->migrateFoundation(false);
        $this->assertSame(0, $this->runStorageMigration('migrate'), Artisan::output());
        $participant = User::factory()->create();
        $attributes = match ($populatedTable) {
            'pendamping_invitations' => [
                'recipient_email_fingerprint' => str_repeat('a', 64),
                'credential_digest' => str_repeat('b', 64),
                'created_at' => '2026-12-01 10:00:00',
                'expires_at' => '2026-12-08 10:00:00',
            ],
            'pendamping_associations' => [
                'pendamping_id' => $this->makePendamping()->getKey(),
                'accepted_at' => '2026-12-01 12:00:00',
            ],
        };
        DB::table($populatedTable)->insert(['participant_id' => $participant->getKey(), ...$attributes]);

        try {
            $this->runStorageMigration('migrate:rollback');
            $this->fail('A populated pendamping table must prevent rollback.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Cannot roll back pendamping storage while invitations or associations exist.', $exception->getMessage());
        }

        $this->assertTrue(Schema::hasTable('pendamping_invitations'));
        $this->assertTrue(Schema::hasTable('pendamping_associations'));
        $this->assertDatabaseHas($populatedTable, ['participant_id' => $participant->getKey(), ...$attributes]);
        $this->assertDatabaseHas('migrations', ['migration' => basename(self::STORAGE, '.php')]);
    }

    public static function legacyShapes(): array
    {
        return ['auth' => [false], 'upstream 339f373' => [true]];
    }

    public static function populatedTables(): array
    {
        return [
            'invitation only' => ['pendamping_invitations'],
            'association only' => ['pendamping_associations'],
        ];
    }

    private function migrateFoundation(bool $upstreamShape): void
    {
        $excluded = $upstreamShape ? [self::STORAGE, ...self::DIVERGENT_MIGRATIONS] : [self::STORAGE];
        $paths = array_values(array_filter(
            glob(database_path('migrations/*.php')),
            fn (string $path): bool => ! in_array(basename($path), $excluded, true),
        ));
        $this->assertSame(0, Artisan::call('migrate', ['--path' => $paths, '--realpath' => true]), Artisan::output());

        if ($upstreamShape) {
            $this->createUpstreamCaseTables();
        }
    }

    private function runStorageMigration(string $command): int
    {
        return Artisan::call($command, [
            '--path' => [database_path('migrations/'.self::STORAGE)],
            '--realpath' => true,
        ]);
    }

    private function legacyRows(): array
    {
        $rows = [];
        foreach (['users', 'guardians', 'interests', 'chat_rooms', 'messages'] as $table) {
            $rows[$table] = DB::table($table)->orderBy('id')->get()->map(fn (object $row): array => (array) $row)->all();
        }

        return $rows;
    }

    private function makePendamping(): User
    {
        return User::factory()->create([
            'role_id' => Role::query()->where('name', 'guardian')->sole()->getKey(),
            'age' => '44',
            'is_verified' => true,
        ]);
    }

    private function seedLegacyCase(bool $upstreamShape): void
    {
        $sender = User::factory()->create(['age' => '23']);
        $receiver = User::factory()->create(['age' => '25']);
        $guardian = $this->makePendamping();
        $approvedAt = '2026-11-30 06:00:00';
        $guardianId = DB::table('guardians')->insertGetId([
            'user_id' => $guardian->getKey(),
            ...($upstreamShape ? ['ward_user_id' => $receiver->getKey()] : []),
        ]);
        $interestId = DB::table('interests')->insertGetId([
            'sender_id' => $sender->getKey(),
            'receiver_id' => $receiver->getKey(),
            'status' => 'LANJUT',
            'sender_approved_at' => $approvedAt,
            'receiver_approved_at' => $approvedAt,
            'sender_guardian_approved_at' => $approvedAt,
            'receiver_guardian_approved_at' => $approvedAt,
            ...($upstreamShape ? ['current_stage' => 4, 'stage4_receiver_guardian_approved_at' => $approvedAt] : []),
        ]);
        $roomId = DB::table('chat_rooms')->insertGetId([
            'interest_id' => $interestId,
            'status' => 'unlocked',
            ...($upstreamShape ? ['expires_at' => '2026-12-07 06:00:00'] : ['guardian_id' => $guardianId]),
        ]);
        DB::table('messages')->insert([
            'room_id' => $roomId,
            'sender_id' => $guardian->getKey(),
            'content' => 'Existing case message',
            'created_at' => $approvedAt,
            ...($upstreamShape ? ['sender_role' => 'guardian'] : []),
        ]);
    }

    private function createUpstreamCaseTables(): void
    {
        // Reproduce the four legacy tables changed in local upstream/main at 339f373.
        Schema::create('guardians', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('ward_user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });

        Schema::create('interests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sender_id')->constrained('users');
            $table->foreignId('receiver_id')->constrained('users');
            $table->enum('status', ['JEDA', 'LANJUT', 'BERHENTI']);
            $table->tinyInteger('current_stage')->default(1);
            $table->timestamp('serious_proposed_at')->nullable();
            $table->text('end_reason')->nullable();
            foreach (['sender', 'receiver', 'sender_guardian', 'receiver_guardian'] as $actor) {
                $table->timestamp($actor.'_approved_at')->nullable();
                $table->timestamp('stage4_'.$actor.'_approved_at')->nullable();
            }
            $table->timestamps();
        });

        Schema::create('chat_rooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('interest_id')->constrained('interests');
            $table->enum('status', ['locked', 'unlocked', 'blocked']);
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('room_id')->constrained('chat_rooms');
            $table->foreignId('sender_id')->constrained('users');
            $table->enum('sender_role', ['candidate', 'guardian', 'system'])->default('candidate');
            $table->text('content');
            $table->timestamps();
        });
    }
}
