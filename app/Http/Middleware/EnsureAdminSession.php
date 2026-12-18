<?php

namespace App\Http\Middleware;

use App\Models\KycVerification;
use App\Models\User;
use App\Models\UserReport;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signed-in moderator (guard `admin`) for every panel page and action.
 * Makes `admin` the default guard for the request, so $request->user() is the moderator.
 */
class EnsureAdminSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('admin');
        /** @var User|null $user */
        $user = $guard->user();

        if (! $user) {
            return redirect()->route('admin.login');
        }

        $user->loadMissing('role');

        // Role changed or account sanctioned since sign-in: end the panel session.
        if (! $user->isModerator() || $user->isSanctioned()) {
            $guard->logout();

            return redirect()->route('admin.login')
                ->withErrors(['email' => 'Akses panel moderator untuk akun ini sudah tidak aktif.']);
        }

        Auth::shouldUse('admin');

        Inertia::share('admin', fn () => [
            'name' => $user->name,
            'role' => $user->role->label ?? $user->role->name,
            'permissions' => $user->adminPermissions(),
            'badges' => [
                'kyc' => KycVerification::forPanel()->where('status', 'pending')->count(),
                'reports' => UserReport::whereIn('status', UserReport::OPEN_STATUSES)->count(),
            ],
            'notifications' => $this->pendingNotifications(),
        ]);

        return $next($request);
    }

    /** @return list<array{id: string, type: string, title: string, body: string, url: string, createdAt: string}> */
    private function pendingNotifications(): array
    {
        $kycItems = KycVerification::forPanel()
            ->where('status', 'pending')
            ->with('user:id,name')
            ->latest('created_at')
            ->limit(6)
            ->get()
            ->map(fn (KycVerification $kyc) => [
                'id' => "kyc-{$kyc->id}",
                'type' => 'kyc',
                'title' => 'Pengajuan KYC Baru',
                'body' => ($kyc->user?->name ?? 'Pengguna').' menunggu verifikasi identitas.',
                'url' => route('admin.kyc', [], false),
                'createdAt' => $kyc->created_at?->locale('id')->diffForHumans() ?? '',
                '_ts' => $kyc->created_at?->getTimestamp() ?? 0,
            ]);

        $reportItems = UserReport::query()
            ->whereIn('status', UserReport::OPEN_STATUSES)
            ->with('reported:id,name')
            ->latest('created_at')
            ->limit(6)
            ->get()
            ->map(fn (UserReport $report) => [
                'id' => "report-{$report->id}",
                'type' => 'report',
                'title' => "Laporan #REP-{$report->id} ({$report->category})",
                'body' => 'Terlapor: '.($report->reported?->name ?? 'Pengguna'),
                'url' => route('admin.reports', [], false),
                'createdAt' => $report->created_at?->locale('id')->diffForHumans() ?? '',
                '_ts' => $report->created_at?->getTimestamp() ?? 0,
            ]);

        return $kycItems
            ->concat($reportItems)
            ->sortByDesc('_ts')
            ->take(10)
            ->map(fn (array $item) => [
                'id' => $item['id'],
                'type' => $item['type'],
                'title' => $item['title'],
                'body' => $item['body'],
                'url' => $item['url'],
                'createdAt' => $item['createdAt'],
            ])
            ->values()
            ->all();
    }
}
