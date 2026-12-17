<?php

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

test('the moderator panel migrations add the new columns', function () {
    expect(Schema::hasColumns('users', ['suspended_until', 'warning_count']))->toBeTrue()
        ->and(Schema::hasColumns('roles', ['label', 'tier', 'description', 'scope', 'is_moderator']))->toBeTrue()
        ->and(Schema::hasColumns('kyc_verifications', ['status', 'is_priority', 'ocr_score', 'liveness_score', 'face_match_score', 'checklist', 'review_note', 'reviewed_by', 'reviewed_at']))->toBeTrue()
        ->and(Schema::hasColumns('user_reports', ['category', 'urgency', 'status', 'chat_room_id', 'evidence_url', 'sanction', 'sanction_days', 'resolution_note', 'handled_by', 'resolved_at']))->toBeTrue()
        ->and(Schema::hasColumns('interests', ['stage', 'akad_at']))->toBeTrue()
        ->and(Schema::hasTable('role_permissions'))->toBeTrue()
        ->and(Schema::hasTable('audit_logs'))->toBeTrue();
});

test('the moderator panel migrations roll back cleanly', function () {
    $steps = DB::table('migrations')->where('migration', '>=', '2026_12_06_000001_add_moderation_columns_to_users_table')->count();
    Artisan::call('migrate:rollback', ['--step' => $steps]);

    expect(Schema::hasColumn('users', 'suspended_until'))->toBeFalse()
        ->and(Schema::hasColumn('kyc_verifications', 'status'))->toBeFalse()
        ->and(Schema::hasColumn('user_reports', 'urgency'))->toBeFalse()
        ->and(Schema::hasColumn('interests', 'stage'))->toBeFalse()
        ->and(Schema::hasColumn('roles', 'is_moderator'))->toBeFalse()
        ->and(Schema::hasTable('role_permissions'))->toBeFalse()
        ->and(Schema::hasTable('audit_logs'))->toBeFalse()
        // Teammates' columns stay untouched.
        ->and(Schema::hasColumns('users', ['is_blocked', 'is_verified']))->toBeTrue();
});

function participant(array $attrs = []): User
{
    return User::factory()->participant()->create(array_merge(['gender' => 'male'], $attrs));
}

test('account status is derived from the sanction and verification columns', function () {
    expect(participant()->accountStatus())->toBe('active')
        ->and(participant(['is_verified' => false])->accountStatus())->toBe('review')
        ->and(participant(['warning_count' => 1])->accountStatus())->toBe('warning')
        ->and(participant(['suspended_until' => now()->addDays(3)])->accountStatus())->toBe('suspended')
        ->and(participant(['suspended_until' => now()->subDay()])->accountStatus())->toBe('active')
        ->and(participant(['is_blocked' => true])->accountStatus())->toBe('banned');
});

test('only blocked or currently suspended accounts count as sanctioned', function () {
    expect(participant()->isSanctioned())->toBeFalse()
        ->and(participant(['is_blocked' => true])->isSanctioned())->toBeTrue()
        ->and(participant(['suspended_until' => now()->addDay()])->isSanctioned())->toBeTrue()
        ->and(participant(['suspended_until' => now()->subDay()])->isSanctioned())->toBeFalse();
});

test('legacy staff flags and grants cannot authorize panel access', function () {
    $legacy = Role::create(['name' => 'super_admin', 'is_moderator' => true]);
    $legacy->permissions()->create(['permission' => 'dashboard']);
    $user = User::factory()->create(['role_id' => $legacy->id]);

    expect($user->isModerator())->toBeFalse()
        ->and($user->hasAdminPermission('dashboard'))->toBeFalse()
        ->and($user->adminPermissions())->toBe([]);

    $this->actingAs($user, 'admin')->get(route('admin.dashboard'))->assertRedirect(route('admin.login'));
});

test('moderators hold only configured panel permissions', function () {
    $moderator = User::factory()->moderator()->create();

    expect($moderator->adminPermissions())->toBe(array_keys(config('admin.permissions')))
        ->and($moderator->hasAdminPermission('unknown'))->toBeFalse();
});

test('audit logs record the actor, action and subject', function () {
    $actor = participant();
    $target = participant();

    $log = AuditLog::record($actor, 'user.warned', 'memberi teguran', $target, ['reason' => 'x']);

    expect($log->fresh())
        ->actor_id->toBe($actor->id)
        ->action->toBe('user.warned')
        ->subject_id->toBe($target->id)
        ->meta->toBe(['reason' => 'x']);
});
