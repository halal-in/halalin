<?php

use App\Models\AuditLog;
use App\Models\UserReport;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withoutVite());

function openReport(array $attrs = []): UserReport
{
    return UserReport::create(array_merge([
        'reporter_id' => makeParticipant(['gender' => 'akhwat'])->id,
        'reported_id' => makeParticipant(['gender' => 'ikhwan'])->id,
        'reason' => 'Meminta nomor WhatsApp pribadi sebelum tahap nadhor.',
        'category' => 'Kontak Pribadi',
        'urgency' => 'sedang',
        'status' => 'open',
    ], $attrs));
}

test('open tickets are listed most urgent first, closed ones are history', function () {
    actingAsModerator();
    openReport(['urgency' => 'rendah']);
    openReport(['urgency' => 'kritis']);
    openReport(['urgency' => 'tinggi', 'status' => 'investigation']);
    openReport(['status' => 'resolved', 'resolved_at' => now()]);

    $this->get(route('admin.reports'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/reports')
        ->has('tickets', 3)
        ->where('tickets.0.urgency', 'kritis')
        ->where('tickets.1.urgency', 'tinggi')
        ->where('tickets.2.urgency', 'rendah')
        ->where('closedTotal', 1)
        ->has('closed', 1)
        ->has('stats', 4)
        ->where('canSanction', true));
});

test('escalating marks the ticket and logs it', function () {
    $mod = actingAsModerator('tim_aduan', ['reports']);
    $report = openReport();

    $this->post(route('admin.reports.escalate', $report))->assertRedirect();

    expect($report->fresh()->status)->toBe('escalated')
        ->and(AuditLog::where('action', 'report.escalated')->where('actor_id', $mod->id)->exists())->toBeTrue();
});

test('closing a ticket needs a written note', function () {
    actingAsModerator();
    $report = openReport();

    $this->post(route('admin.reports.close', $report), ['outcome' => 'dismiss', 'note' => ''])
        ->assertSessionHasErrors('note');

    expect($report->fresh()->status)->toBe('open');
});

test('executing a sanction applies it to the reported user and resolves the ticket', function (string $sanction, array $expect) {
    $mod = actingAsModerator('tim_aduan', ['reports', 'sanctions']);
    $report = openReport();

    $this->post(route('admin.reports.close', $report), [
        'outcome' => 'sanction', 'sanction' => $sanction, 'days' => 14, 'note' => 'Terbukti meminta kontak pribadi.',
    ])->assertRedirect();

    $report->refresh();
    $reported = $report->reported->fresh();
    expect($report->status)->toBe('resolved')
        ->and($report->sanction)->toBe($sanction)
        ->and($report->handled_by)->toBe($mod->id)
        ->and($report->resolution_note)->toBe('Terbukti meminta kontak pribadi.')
        ->and($reported->accountStatus())->toBe($expect['status'])
        ->and($reported->warning_count)->toBe($expect['warnings'])
        ->and(AuditLog::where('action', 'report.resolved')->exists())->toBeTrue();
})->with([
    'warning' => ['warning', ['status' => 'warning', 'warnings' => 1]],
    'suspend' => ['suspend', ['status' => 'suspended', 'warnings' => 0]],
    'ban' => ['ban', ['status' => 'banned', 'warnings' => 0]],
]);

test('dismissing leaves the reported user untouched', function () {
    actingAsModerator();
    $report = openReport();

    $this->post(route('admin.reports.close', $report), ['outcome' => 'dismiss', 'note' => 'Tidak terbukti.'])->assertRedirect();

    expect($report->fresh()->status)->toBe('dismissed')
        ->and($report->reported->fresh()->accountStatus())->toBe('active');
});

test('a ticket that is already closed cannot be closed again', function () {
    actingAsModerator();
    $report = openReport(['status' => 'resolved', 'resolved_at' => now()]);

    $this->post(route('admin.reports.close', $report), ['outcome' => 'sanction', 'sanction' => 'ban', 'note' => 'Lagi lagi'])
        ->assertSessionHasErrors('outcome');

    expect($report->reported->fresh()->is_blocked)->toBeFalse();
});

test('closing needs the sanctions permission', function () {
    actingAsModerator('tim_aduan', ['reports']);
    $report = openReport();

    $this->post(route('admin.reports.close', $report), ['outcome' => 'dismiss', 'note' => 'Tidak terbukti.'])->assertForbidden();
});
