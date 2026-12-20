<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\KycVerification;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /** Stages shown on "Chart Aktivitas Ta'aruf" (akad is summarised separately). */
    private const STAGES = [
        'biodata' => ['Pengajuan & Tukar Biodata', 'blue'],
        'tanya_jawab' => ['Tanya Jawab (Grup Moderator)', 'green'],
        'nadhor' => ['Nadhor & Temu Wali', 'amber'],
        'khitbah' => ['Khitbah / Menuju Akad', 'deep'],
    ];

    public function __invoke(): Response
    {
        return Inertia::render('admin/dashboard', [
            'stats' => $this->stats(),
            'growth' => [
                'verifiedPhone' => $this->verifiedShare(),
                'ranges' => $this->growthRanges(),
            ],
            'taarufStages' => $this->taarufStages(),
            'taarufSummary' => $this->taarufSummary(),
            'activities' => $this->activities(),
            'kycRequests' => KycVerification::forPanel()->with('user')
                ->where('status', 'pending')
                ->orderByDesc('is_priority')->orderBy('created_at')
                ->limit(2)->get()
                ->map(fn (KycVerification $kyc) => [
                    'id' => $kyc->id,
                    'name' => $kyc->user->name,
                    'detail' => $kyc->test_gender !== null ? 'Pengajuan identitas uji' : ($kyc->ocr_score
                        ? "Foto KTP & Selfie diunggah · OCR {$kyc->ocr_score}%"
                        : 'Foto KTP & Selfie diunggah'),
                ])->all(),
            'reportRequests' => $this->urgentReports()->limit(1)->get()
                ->map(fn (UserReport $report) => [
                    'id' => $report->id,
                    'title' => "Laporan #REP-{$report->id}",
                    'detail' => 'Pelapor: "'.str($report->reason)->limit(60).'"',
                    'priority' => in_array($report->urgency, ['kritis', 'tinggi'], true),
                ])->all(),
            'kycReviewHours' => config('admin.kyc_review_hours'),
        ]);
    }

    /** @return list<array<string, string>> */
    private function stats(): array
    {
        $now = now();
        $recent = User::participants()->where('created_at', '>=', $now->copy()->subDays(30))->count();
        $previous = User::participants()
            ->whereBetween('created_at', [$now->copy()->subDays(60), $now->copy()->subDays(30)])
            ->count();
        $growth = $previous > 0 ? (int) round(($recent - $previous) / $previous * 100) : null;

        $kycPending = KycVerification::forPanel()->where('status', 'pending')->count();
        $openReports = UserReport::whereIn('status', UserReport::OPEN_STATUSES);
        $reportCount = (clone $openReports)->count();
        $critical = (clone $openReports)->where('urgency', 'kritis')->count();

        $active = $this->activeInterests()->count();
        $newPairs = $this->activeInterests()->where('created_at', '>=', $now->copy()->subDays(7))->count();

        return [
            [
                'label' => 'Pendaftar Baru', 'value' => (string) $recent,
                'pill' => $growth === null ? '30 hari' : ($growth >= 0 ? "+{$growth}%" : "{$growth}%"),
                'pillTone' => $growth !== null && $growth < 0 ? 'warning' : 'up', 'icon' => 'users', 'tone' => 'deep',
            ],
            [
                'label' => 'KYC Pending', 'value' => (string) $kycPending,
                'pill' => $kycPending > 0 ? 'Perlu Review' : 'Antrean Kosong',
                'pillTone' => $kycPending > 0 ? 'warning' : 'up', 'icon' => 'id-card', 'tone' => 'amber',
            ],
            [
                'label' => 'Laporan', 'value' => (string) $reportCount,
                'pill' => $critical > 0 ? "{$critical} Kritis" : 'Tidak Ada Kritis',
                'pillTone' => $critical > 0 ? 'danger' : 'up', 'icon' => 'flag', 'tone' => 'red',
            ],
            [
                'label' => "Ta'aruf Aktif", 'value' => (string) $active,
                'pill' => "+{$newPairs} pasang", 'pillTone' => 'up', 'icon' => 'heart', 'tone' => 'green',
            ],
        ];
    }

    private function activeInterests()
    {
        return Interest::where('status', 'LANJUT')
            ->where(fn ($q) => $q->whereNull('stage')->orWhere('stage', '!=', 'akad'));
    }

    private function verifiedShare(): int
    {
        $total = User::participants()->count();

        return $total === 0 ? 0 : (int) round(User::participants()->where('is_verified', true)->count() / $total * 100);
    }

    /** @return list<array<string, mixed>> */
    private function growthRanges(): array
    {
        $today = Carbon::today()->locale('id');

        // 7 days: one bucket per day.
        $week = collect(range(6, 0))->map(fn (int $d) => [
            $today->copy()->subDays($d),
            $today->copy()->subDays($d)->endOfDay(),
            $d === 0 ? 'Hari Ini' : $today->copy()->subDays($d)->translatedFormat('D'),
        ]);

        // 30 days: six 5-day buckets ending today.
        $month = collect(range(5, 0))->map(fn (int $b) => [
            $today->copy()->subDays($b * 5 + 4),
            $today->copy()->subDays($b * 5)->endOfDay(),
            $b === 0 ? 'Hari Ini' : $today->copy()->subDays($b * 5)->translatedFormat('d M'),
        ]);

        // Current calendar month: one bucket per week.
        $start = $today->copy()->startOfMonth();
        $weeks = collect();
        for ($i = 0; $start->copy()->addWeeks($i)->lte($today); $i++) {
            $from = $start->copy()->addWeeks($i);
            $weeks->push([$from, $from->copy()->addDays(6)->endOfDay()->min($today->copy()->endOfDay()), 'Pekan '.($i + 1)]);
        }

        return [
            $this->range('7d', '7 Hari', $week, 7),
            $this->range('30d', '30 Hari', $month, 30),
            $this->range('month', 'Bulan Ini', $weeks, max(1, $today->day)),
        ];
    }

    /** @param  Collection<int, array{0: Carbon, 1: Carbon, 2: string}>  $buckets */
    private function range(string $key, string $label, $buckets, int $days): array
    {
        $count = fn (string $gender, Carbon $from, Carbon $to) => User::participants()
            ->where('gender', User::PANEL_GENDER[$gender])->whereBetween('created_at', [$from, $to])->count();

        $ikhwan = $buckets->map(fn ($b) => $count('ikhwan', $b[0], $b[1]))->all();
        $akhwat = $buckets->map(fn ($b) => $count('akhwat', $b[0], $b[1]))->all();
        $total = array_sum($ikhwan) + array_sum($akhwat);

        return [
            'key' => $key,
            'label' => $label,
            'labels' => $buckets->pluck(2)->all(),
            'ikhwan' => $ikhwan,
            'akhwat' => $akhwat,
            'totals' => ['ikhwan' => array_sum($ikhwan), 'akhwat' => array_sum($akhwat)],
            'average' => round($total / $days, 1),
        ];
    }

    /** @return list<array<string, mixed>> */
    private function taarufStages(): array
    {
        $counts = Interest::whereIn('stage', array_keys(self::STAGES))
            ->selectRaw('stage, count(*) as total')->groupBy('stage')->pluck('total', 'stage');

        return collect(self::STAGES)->map(fn (array $meta, string $stage) => [
            'label' => $meta[0],
            'pairs' => (int) ($counts[$stage] ?? 0),
            'color' => $meta[1],
        ])->values()->all();
    }

    /** @return array{akadThisMonth: int, averageDays: int} */
    private function taarufSummary(): array
    {
        $akad = Interest::whereNotNull('akad_at')->get(['created_at', 'akad_at']);

        return [
            'akadThisMonth' => $akad->filter(fn (Interest $i) => $i->akad_at->isSameMonth(now()))->count(),
            'averageDays' => $akad->isEmpty() ? 0 : (int) round($akad->avg(fn (Interest $i) => $i->created_at->diffInDays($i->akad_at, true))),
        ];
    }

    /** @return list<array<string, mixed>> */
    private function activities(): array
    {
        $tags = [
            'kyc.approved' => ['KYC Disetujui', 'green'], 'kyc.rejected' => ['KYC Ditolak', 'red'],
            'kyc.reupload' => ['Unggah Ulang', 'amber'], 'user.warned' => ['Teguran', 'amber'],
            'user.suspended' => ['Suspend', 'red'], 'user.banned' => ['Banned', 'red'],
            'report.resolved' => ['Sanksi', 'red'], 'report.dismissed' => ['Laporan Ditutup', 'green'],
            'report.escalated' => ['Eskalasi', 'amber'], 'role.matrix_updated' => ['Hak Akses', 'green'],
            'taaruf.nadhor_scheduled' => ['Jadwal Nadhor', 'green'],
        ];

        return AuditLog::with(['actor.role', 'subject'])
            ->where('action', 'not like', 'auth.%')
            ->latest('created_at')->latest('id')->limit(4)->get()
            ->map(function (AuditLog $log) use ($tags) {
                [$tag, $tone] = $tags[$log->action] ?? ['Aktivitas', 'green'];
                $subject = $log->subject instanceof User ? ' '.$log->subject->name : '';

                return [
                    'initials' => $log->actor
                        ? str($log->actor->name)->replace(['Ust.', 'Bpk.'], '')->squish()->explode(' ')->take(2)->map(fn ($w) => mb_substr($w, 0, 1))->implode('')
                        : null,
                    'actor' => $log->actor?->name ?? 'Sistem',
                    'text' => $log->description.$subject.'.',
                    'time' => $log->created_at->locale('id')->diffForHumans(),
                    'tag' => $tag,
                    'tone' => $tone,
                ];
            })->all();
    }

    private function urgentReports()
    {
        return UserReport::whereIn('status', UserReport::OPEN_STATUSES)
            ->orderByRaw("case urgency when 'kritis' then 4 when 'tinggi' then 3 when 'sedang' then 2 else 1 end desc")
            ->orderBy('created_at');
    }
}
