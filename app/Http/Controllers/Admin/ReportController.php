<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\FlashesToast;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use App\Models\PendampingAssociation;
use App\Models\User;
use App\Models\UserReport;
use App\Notifications\AccountModerationNotification;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Laporan Pengguna: report triage and sanctions (FR-15, FR-18). */
class ReportController extends Controller
{
    use FlashesToast;

    /** Response target per urgency, in minutes (shown as "Tenggat SLA"). */
    private const SLA_MINUTES = ['kritis' => 60, 'tinggi' => 120, 'sedang' => 360, 'rendah' => 1440];

    public function index(Request $request): Response
    {
        $relations = ['reporter.kycVerifications', 'reported.kycVerifications', 'chatRoom'];
        $urgencyOrder = "case urgency when 'kritis' then 4 when 'tinggi' then 3 when 'sedang' then 2 else 1 end desc";

        $open = UserReport::with($relations)->whereIn('status', UserReport::OPEN_STATUSES)
            ->orderByRaw($urgencyOrder)->orderBy('created_at')->get();
        $closedQuery = UserReport::whereIn('status', ['resolved', 'dismissed']);
        $closed = (clone $closedQuery)->with($relations)->latest('resolved_at')->limit(10)->get();

        return Inertia::render('admin/reports', [
            'stats' => $this->stats($open),
            'closedTotal' => $closedQuery->count(),
            'canSanction' => $request->user()->hasAdminPermission('sanctions'),
            'tickets' => $open->map(fn (UserReport $r) => $this->present($r))->all(),
            'closed' => $closed->map(fn (UserReport $r) => $this->present($r))->all(),
        ]);
    }

    public function escalate(Request $request, UserReport $report): RedirectResponse
    {
        $this->ensureOpen($report, 'outcome');

        $report->update(['status' => 'escalated', 'handled_by' => $request->user()->id]);
        AuditLog::record($request->user(), 'report.escalated', "mengeskalasi laporan #REP-{$report->id} ke Dewan Syariah terkait", $report->reported);

        return $this->toastBack("Tiket #REP-{$report->id} dieskalasi ke Dewan Syariah.");
    }

    public function close(Request $request, UserReport $report): RedirectResponse
    {
        $data = $request->validate([
            'outcome' => ['required', Rule::in(['sanction', 'dismiss'])],
            'sanction' => ['required_if:outcome,sanction', 'nullable', Rule::in(['warning', 'suspend', 'ban'])],
            'days' => ['required_if:sanction,suspend', 'nullable', 'integer', 'min:1', 'max:90'],
            'note' => ['required', 'string', 'min:5', 'max:2000'],
        ], [
            'note.required' => 'Catatan penindakan wajib diisi.',
            'note.min' => 'Catatan penindakan minimal 5 karakter.',
            'sanction.required_if' => 'Pilih tingkat sanksi.',
            'days.required_if' => 'Pilih lama suspend.',
        ]);

        $this->ensureOpen($report, 'outcome');
        $reported = $report->reported;
        $actor = $request->user();

        if ($data['outcome'] === 'dismiss') {
            $report->update([
                'status' => 'dismissed', 'resolution_note' => $data['note'],
                'handled_by' => $actor->id, 'resolved_at' => now(),
            ]);
            AuditLog::record($actor, 'report.dismissed', "membatalkan laporan #REP-{$report->id} (tidak terbukti) terhadap", $reported, ['note' => $data['note']]);

            return $this->toastBack("Laporan #REP-{$report->id} dibatalkan.");
        }

        abort_unless($reported->isParticipant(), 403, "Sanksi hanya dapat diberikan kepada peserta ta'aruf.");

        $days = $data['sanction'] === 'suspend' ? (int) $data['days'] : null;
        $until = $days !== null ? now()->addDays($days) : null;
        match ($data['sanction']) {
            'warning' => $reported->increment('warning_count'),
            'suspend' => $reported->update(['suspended_until' => $until]),
            'ban' => $reported->update(['is_blocked' => true]),
        };

        if ($data['sanction'] === 'suspend') {
            Interest::query()
                ->active()
                ->where(fn ($q) => $q->where('sender_id', $reported->id)->orWhere('receiver_id', $reported->id))
                ->where('status', Interest::STATUS_LANJUT)
                ->update(['status' => Interest::STATUS_JEDA]);
        } elseif ($data['sanction'] === 'ban') {
            $activeIds = Interest::query()
                ->active()
                ->where(fn ($q) => $q->where('sender_id', $reported->id)->orWhere('receiver_id', $reported->id))
                ->pluck('id');
            if ($activeIds->isNotEmpty()) {
                Interest::query()->whereIn('id', $activeIds)->update([
                    'status' => Interest::STATUS_BERHENTI,
                    'end_type' => Interest::END_TERMINATED,
                    'end_reason' => 'Akun diblokir oleh moderator.',
                    'ended_by' => $actor->id,
                    'ended_at' => now(),
                ]);
                ChatRoom::query()->whereIn('interest_id', $activeIds)->update(['status' => 'blocked']);
            }
        }

        $report->update([
            'status' => 'resolved', 'sanction' => $data['sanction'], 'sanction_days' => $days,
            'resolution_note' => $data['note'], 'handled_by' => $actor->id, 'resolved_at' => now(),
        ]);

        $label = ['warning' => 'teguran resmi', 'suspend' => "suspend {$days} hari", 'ban' => 'banned & blokir akun'][$data['sanction']];
        AuditLog::record($actor, 'report.resolved', "menutup laporan #REP-{$report->id} dengan sanksi {$label} untuk", $reported, [
            'sanction' => $data['sanction'], 'days' => $days, 'note' => $data['note'],
        ]);

        $reported->notify(new AccountModerationNotification(
            category: 'sanction',
            action: "user.{$data['sanction']}",
            title: match ($data['sanction']) {
                'warning' => 'Peringatan Resmi (SP)',
                'suspend' => "Akun Ditangguhkan ({$days} Hari)",
                'ban' => 'Akun Diblokir Permanen',
            },
            body: "Moderator menindaklanjuti pelanggaran adab: {$data['note']}",
            url: route('brandykeun.safety.index', [], false),
        ));

        return $this->toastBack(ucfirst($label)." untuk {$reported->name}, tiket #REP-{$report->id} ditutup.");
    }

    /* ------------------------------------------------------------------ */

    private function ensureOpen(UserReport $report, string $field): void
    {
        if (! in_array($report->status, UserReport::OPEN_STATUSES, true)) {
            throw ValidationException::withMessages([$field => 'Tiket ini sudah ditutup.']);
        }
    }

    /** @param  Collection<int, UserReport>  $open */
    private function stats($open): array
    {
        $monthStart = now()->startOfMonth();
        $doneThisMonth = UserReport::whereIn('status', ['resolved', 'dismissed'])->where('resolved_at', '>=', $monthStart)->get(['created_at', 'resolved_at']);
        $doneLastMonth = UserReport::whereIn('status', ['resolved', 'dismissed'])
            ->whereBetween('resolved_at', [$monthStart->copy()->subMonth(), $monthStart])->count();
        $avgMinutes = $doneThisMonth->isEmpty() ? null
            : (int) round($doneThisMonth->avg(fn (UserReport $r) => $r->created_at->diffInMinutes($r->resolved_at, true)));

        $categories = UserReport::whereNotNull('category')->selectRaw('category, count(*) as total')
            ->groupBy('category')->orderByDesc('total')->get();
        $top = $categories->first();
        $share = $top ? (int) round($top->total / max(1, $categories->sum('total')) * 100) : 0;

        $change = $doneLastMonth > 0 ? (int) round(($doneThisMonth->count() - $doneLastMonth) / $doneLastMonth * 100) : null;

        return [
            ['key' => 'open', 'label' => 'Tiket Terbuka', 'value' => (string) $open->count(), 'unit' => 'Kasus', 'note' => null, 'share' => null],
            ['key' => 'done', 'label' => 'Selesai Bulan Ini', 'value' => (string) $doneThisMonth->count(), 'unit' => 'Kasus Ditangani',
                'note' => $change === null ? 'Belum ada pembanding bulan lalu' : ($change >= 0 ? "+{$change}%" : "{$change}%").' dibanding bulan lalu', 'share' => null],
            ['key' => 'response', 'label' => 'Rata-rata Respon', 'value' => $avgMinutes === null ? '–' : (string) $avgMinutes, 'unit' => 'Menit', 'note' => 'Target SLA: < 60 menit', 'share' => null],
            ['key' => 'top', 'label' => 'Pelanggaran Terbanyak', 'value' => $top?->category ?? 'Belum ada data', 'unit' => null,
                'note' => $top ? "{$share}% dari total insiden" : '0% dari total insiden', 'share' => $share],
        ];
    }

    /** @return array<string, mixed> */
    private function present(UserReport $report): array
    {
        $person = fn (User $u) => [
            'id' => 'Z-'.$u->id,
            'name' => $u->name,
            'gender' => $u->panelGender(),
            'initials' => collect(explode(' ', $u->name))->take(2)->map(fn ($w) => mb_substr($w, 0, 1))->implode(''),
        ];

        $kyc = $report->reported->kycVerifications->whereNull('test_gender')->sortByDesc('id')->first();
        $deadline = $report->created_at->copy()->addMinutes(self::SLA_MINUTES[$report->urgency]);
        $sla = $deadline->isFuture()
            ? $deadline->locale('id')->diffForHumans(parts: 2, short: true, syntax: CarbonInterface::DIFF_ABSOLUTE)
            : 'Lewat '.$deadline->locale('id')->diffForHumans(parts: 1, short: true, syntax: CarbonInterface::DIFF_ABSOLUTE);

        $transcript = ! empty($report->evidence_messages)
            ? collect($report->evidence_messages)->map(fn (array $m) => [
                'kind' => 'message',
                'author' => $m['sender_name'] ?? 'Pengguna',
                'time' => trim(($m['sent_at'] ?? '').' WIB'),
                'text' => $m['plaintext'] ?? '',
                'flagged' => ((int) ($m['sender_id'] ?? 0)) === (int) $report->reported_id,
            ])->values()->all()
            : ($report->chatRoom
                ? Message::with('sender')->where('room_id', $report->chatRoom->id)->latest('id')->limit(30)->get()->reverse()->values()
                    ->map(fn (Message $m) => [
                        'kind' => 'message',
                        'author' => $m->sender?->name ?? 'Pengguna',
                        'time' => $m->created_at->format('H:i').' WIB',
                        'text' => $m->content,
                        'flagged' => $m->sender_id === $report->reported_id,
                    ])->all()
                : []);

        return [
            'id' => 'REP-'.$report->id,
            'reportId' => $report->id,
            'title' => str($report->reason)->limit(70)->toString(),
            'urgency' => $report->urgency,
            'status' => $report->status === 'open' ? 'urgent' : 'investigation',
            'escalated' => $report->status === 'escalated',
            'time' => $report->created_at->locale('id')->diffForHumans(short: true),
            'category' => $report->category ?? 'Lainnya',
            'room' => $report->chatRoom ? 'CHAT-'.$report->chatRoom->id : null,
            'sla' => $sla,
            'companion' => null,
            'reporter' => $person($report->reporter) + ['credible' => null, 'anonymous' => false],
            'reported' => $person($report->reported) + [
                'warnings' => $report->reported->warning_count,
                'identity' => match ($kyc?->status) {
                    'approved' => 'KTP Sah / KYC Valid',
                    'pending' => 'KYC Menunggu Review',
                    null => 'Belum Mengirim KYC',
                    default => 'KYC Belum Valid',
                },
                'waliContact' => $this->waliContactFor($report->reported),
            ],
            'chronology' => $report->reason,
            'transcript' => $transcript,
            'attachment' => $report->evidence_url !== null,
            'attachmentUrl' => $report->evidence_url && Storage::disk('local')->exists($report->evidence_url)
                ? route('brandykeun.reports.evidence', $report)
                : null,
            'resolution' => $report->resolution_note,
        ];
    }

    private function waliContactFor(User $user): string
    {
        $wali = PendampingAssociation::with('pendamping:id,name,phone_number')
            ->where('participant_id', $user->id)
            ->first()?->pendamping
            ?? Guardian::with('user:id,name,phone_number')
                ->where('ward_user_id', $user->id)
                ->first()?->user;

        if (! $wali) {
            return 'Belum tercatat';
        }

        return $wali->phone_number
            ? "{$wali->name} ({$wali->phone_number})"
            : $wali->name;
    }
}
