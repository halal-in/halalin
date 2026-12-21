<?php

namespace Tests\Feature;

use App\Domain\Cv\CvPublicationContentValidator;
use App\Models\CvPublication;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class MarinasiMigrationUpgradeTest extends TestCase
{
    private const DRAFTS = '2026_12_01_000001_create_cv_drafts_table.php';

    private const PUBLICATIONS = '2026_12_01_000002_create_cv_publications_table.php';

    private const PENDAMPING = '2026_12_01_000001_create_pendamping_storage.php';

    private const AUTH_TABLES = ['roles', 'users', 'policy_consents'];

    private const CV_TABLES = ['cv_drafts', 'cv_publications'];

    private const PENDAMPING_TABLES = ['pendamping_invitations', 'pendamping_associations'];

    private const UPGRADE_BATCH = 2;

    public function test_pendamping_upgrade_and_targeted_rollback_preserve_populated_cv_schema(): void
    {
        [$owner, $wali] = $this->migrateSource([self::PENDAMPING]);
        $this->seedCv($owner);
        $source = $this->rows([...self::AUTH_TABLES, ...self::CV_TABLES, 'migrations']);
        foreach (self::PENDAMPING_TABLES as $table) {
            $this->assertFalse(Schema::hasTable($table));
        }

        $this->migrate([self::PENDAMPING]);
        $this->assertUpgradeBatch(self::PENDAMPING);
        foreach (self::PENDAMPING_TABLES as $table) {
            $this->assertDatabaseEmpty($table);
        }
        $this->assertSame($this->sourceRows($source), $this->rows([...self::AUTH_TABLES, ...self::CV_TABLES]));
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));

        $this->seedPendamping($owner, $wali);
        $combined = $this->rows([...array_keys($source), ...self::PENDAMPING_TABLES]);
        $this->assertRollbackRefused(self::PENDAMPING, 'Cannot roll back pendamping storage while invitations or associations exist.');
        $this->assertSame($combined, $this->rows(array_keys($combined)));

        DB::table('pendamping_invitations')->delete();
        DB::table('pendamping_associations')->delete();
        $this->assertSame(0, $this->rollback(self::PENDAMPING), Artisan::output());
        foreach (self::PENDAMPING_TABLES as $table) {
            $this->assertFalse(Schema::hasTable($table));
        }
        $this->assertSame($source, $this->rows(array_keys($source)));
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));
    }

    public function test_cv_upgrade_and_targeted_rollbacks_preserve_populated_pendamping_schema(): void
    {
        [$owner, $wali] = $this->migrateSource([self::DRAFTS, self::PUBLICATIONS]);
        $this->seedPendamping($owner, $wali);
        $source = $this->rows([...self::AUTH_TABLES, ...self::PENDAMPING_TABLES, 'migrations']);
        foreach (self::CV_TABLES as $table) {
            $this->assertFalse(Schema::hasTable($table));
        }

        $this->migrate([self::DRAFTS, self::PUBLICATIONS]);
        $this->assertUpgradeBatch(self::DRAFTS);
        $this->assertUpgradeBatch(self::PUBLICATIONS);
        foreach (self::CV_TABLES as $table) {
            $this->assertDatabaseEmpty($table);
        }
        $this->assertSame($this->sourceRows($source), $this->rows([...self::AUTH_TABLES, ...self::PENDAMPING_TABLES]));
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));

        $this->seedCv($owner);
        $combined = $this->rows([...array_keys($source), ...self::CV_TABLES]);
        $this->assertRollbackRefused(self::PUBLICATIONS, 'The CV publications table contains publication or visibility state. Preserve that data before rollback.');
        $this->assertSame($combined, $this->rows(array_keys($combined)));

        // The draft migration intentionally permits rollback with draft data present.
        $this->assertSame(0, $this->rollback(self::DRAFTS), Artisan::output());
        $this->assertFalse(Schema::hasTable('cv_drafts'));
        $this->assertDatabaseMissing('migrations', ['migration' => basename(self::DRAFTS, '.php')]);
        $this->assertUpgradeBatch(self::PUBLICATIONS);
        $this->assertSame($combined['cv_publications'], $this->rows(['cv_publications'])['cv_publications']);
        $this->assertSame($this->sourceRows($source), $this->rows([...self::AUTH_TABLES, ...self::PENDAMPING_TABLES]));

        DB::table('cv_publications')->delete();
        $this->assertSame(0, $this->rollback(self::PUBLICATIONS), Artisan::output());
        $this->assertFalse(Schema::hasTable('cv_publications'));
        $this->assertSame($source, $this->rows(array_keys($source)));
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));
    }

    private function migrateSource(array $excluded): array
    {
        $this->assertSame('', DB::selectOne('PRAGMA database_list')->file);
        $this->assertSame(1, (int) DB::selectOne('PRAGMA foreign_keys')->foreign_keys);
        $this->assertFalse(Schema::hasTable('migrations'));
        $paths = array_map('basename', glob(database_path('migrations/*.php')));
        $this->migrate(array_values(array_diff($paths, $excluded)));
        $this->assertSame(1, (int) DB::table('migrations')->max('batch'));

        $owner = User::factory()->create(['location' => 'Bandung']);
        $wali = User::factory()->create(['role_id' => Role::query()->where('name', 'guardian')->sole()->id]);
        $owner->policyConsents()->create([
            'policy_identifier' => 'terms_of_service', 'policy_version' => 'v1', 'accepted_at' => now(),
        ]);

        return [$owner, $wali];
    }

    private function seedCv(User $owner): void
    {
        $answers = [
            'maritalStatus' => 'Belum pernah menikah',
            'about' => 'Private fixture introduction: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
            'readiness' => 'Siap berdiskusi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.',
            'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
            'relocation' => 'Didiskusikan bersama',
            'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
            'hobbies' => 'Membaca buku dan bersepeda pagi',
        ];
        $owner->cvDraft()->create(['answers' => $answers, 'lock_version' => 2]);
        $maximums = array_replace(
            array_fill_keys(array_keys(CvPublicationContentValidator::fields()), 'owner_only'),
            ['hobbies' => 'catalog'],
        );
        $publication = new CvPublication;
        $publication->user()->associate($owner);
        $publication->recordSnapshot($answers, $maximums, now());
        $publication->setVisibilityPreferences(['hobbies' => 'protected'], $maximums);
        $publication->save();
    }

    private function seedPendamping(User $owner, User $wali): void
    {
        $owner->pendampingInvitation()->create([
            'recipient_email_fingerprint' => str_repeat('a', 64), 'credential_digest' => str_repeat('b', 64),
            'created_at' => now(), 'expires_at' => now()->addWeek(),
        ]);
        $owner->pendampingAssociation()->create(['pendamping_id' => $wali->id, 'accepted_at' => now()]);
    }

    private function migrate(array $files): void
    {
        $paths = array_map(fn (string $file) => database_path('migrations/'.$file), $files);
        $this->assertSame(0, Artisan::call('migrate', ['--path' => $paths, '--realpath' => true]), Artisan::output());
    }

    private function rollback(string $file): int
    {
        return Artisan::call('migrate:rollback', [
            '--path' => [database_path('migrations/'.$file)], '--realpath' => true, '--batch' => self::UPGRADE_BATCH,
        ]);
    }

    private function assertRollbackRefused(string $file, string $message): void
    {
        try {
            $this->rollback($file);
            $this->fail('Expected populated storage to prevent rollback.');
        } catch (RuntimeException $exception) {
            $this->assertSame($message, $exception->getMessage());
        }
        $this->assertUpgradeBatch($file);
    }

    private function assertUpgradeBatch(string $file): void
    {
        $this->assertDatabaseHas('migrations', ['migration' => basename($file, '.php'), 'batch' => self::UPGRADE_BATCH]);
    }

    private function rows(array $tables): array
    {
        $rows = [];
        foreach ($tables as $table) {
            $key = $table === 'pendamping_invitations' ? 'participant_id' : 'id';
            $rows[$table] = DB::table($table)->orderBy($key)->get()->map(fn (object $row) => (array) $row)->all();
        }

        return $rows;
    }

    private function sourceRows(array $snapshot): array
    {
        unset($snapshot['migrations']);

        return $snapshot;
    }
}
