<?php

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

test('the moderator panel migrations add the new columns', function () {
    expect(Schema::hasColumns('users', ['gender', 'suspended_until', 'warning_count']))->toBeTrue()
        ->and(Schema::hasColumns('roles', ['label', 'tier', 'description', 'scope', 'is_moderator']))->toBeTrue()
        ->and(Schema::hasColumns('kyc_verifications', ['status', 'is_priority', 'ocr_score', 'liveness_score', 'face_match_score', 'checklist', 'review_note', 'reviewed_by', 'reviewed_at']))->toBeTrue()
        ->and(Schema::hasColumns('user_reports', ['category', 'urgency', 'status', 'chat_room_id', 'evidence_url', 'sanction', 'sanction_days', 'resolution_note', 'handled_by', 'resolved_at']))->toBeTrue()
        ->and(Schema::hasColumns('interests', ['stage', 'akad_at']))->toBeTrue()
        ->and(Schema::hasTable('role_permissions'))->toBeTrue()
        ->and(Schema::hasTable('audit_logs'))->toBeTrue();
});

test('the moderator panel migrations roll back cleanly', function () {
    Artisan::call('migrate:rollback', ['--step' => 7]);

    expect(Schema::hasColumn('users', 'gender'))->toBeFalse()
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
    return User::factory()->participant()->create(array_merge(['gender' => 'ikhwan'], $attrs));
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

test('moderator permissions come from role_permissions and super admin has all', function () {
    $reviewer = Role::create(['name' => 'reviewer_kyc', 'is_moderator' => true]);
    $reviewer->permissions()->create(['permission' => 'kyc_view']);
    $super = Role::create(['name' => 'super_admin', 'is_moderator' => true]);

    $r = participant(['role_id' => $reviewer->id]);
    $s = participant(['role_id' => $super->id]);

    expect($r->isModerator())->toBeTrue()
        ->and($r->hasAdminPermission('kyc_view'))->toBeTrue()
        ->and($r->hasAdminPermission('reports'))->toBeFalse()
        ->and($s->hasAdminPermission('rbac'))->toBeTrue()
        ->and(participant()->isModerator())->toBeFalse();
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
