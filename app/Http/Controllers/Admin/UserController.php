<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\FlashesToast;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\PendampingAssociation;
use App\Models\User;
use App\Notifications\AccountModerationNotification;
use App\Support\AccountProgress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Manajemen Pengguna: participants (role `user`) with filters and sanctions. */
class UserController extends Controller
{
    use FlashesToast;

    private const PER_PAGE = 15;

    public function index(Request $request): Response
    {
        $filters = $this->filters($request);
        $page = $this->query($filters)->latest('created_at')->latest('id')->paginate(self::PER_PAGE)->withQueryString();

        return Inertia::render('admin/users', [
            'stats' => $this->stats(),
            'filters' => $filters,
            'pagination' => [
                'currentPage' => $page->currentPage(),
                'lastPage' => $page->lastPage(),
                'total' => $page->total(),
                'from' => $page->firstItem() ?? 0,
                'to' => $page->lastItem() ?? 0,
            ],
            'users' => collect($page->items())->map(fn (User $u) => $this->present($u))->all(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $rows = $this->query($this->filters($request))->latest('created_at')->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel keeps non-ASCII names intact
            fputcsv($out, ['ID', 'Nama', 'Email', 'Gender', 'Usia', 'Domisili', 'KYC', 'Wali', 'Status Akun', "Status Ta'aruf", 'Registrasi']);
            foreach ($rows as $user) {
                $p = $this->present($user);
                fputcsv($out, [$p['code'], $p['name'], $user->email, $p['gender'] ?? '-', $p['age'], $p['city'], $p['kyc']['label'], $p['wali']['label'], $p['account']['label'], $p['taaruf']['title'], $p['registered']]);
            }
            fclose($out);
        }, 'zawjan-pengguna-'.now()->format('Ymd').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function warn(Request $request, User $user): RedirectResponse
    {
        $this->ensureParticipant($user);
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:1000']], $this->messages());

        $user->increment('warning_count');
        AuditLog::record($request->user(), 'user.warned', 'memberi teguran resmi (SP) kepada', $user, ['reason' => $data['reason']]);

        $user->notify(new AccountModerationNotification(
            category: 'sanction',
            action: 'user.warned',
            title: 'Peringatan Resmi (SP)',
            body: "Anda menerima teguran moderator: {$data['reason']}",
            url: route('brandykeun.safety.index', [], false),
        ));

        return $this->toastBack("Teguran (SP) dikirim ke {$user->name}.");
    }

    public function suspend(Request $request, User $user): RedirectResponse
    {
        $this->ensureParticipant($user);
        $data = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
            'days' => ['required', 'integer', 'min:1', 'max:90'],
        ], $this->messages());

        $until = now()->addDays((int) $data['days']);
        $user->update(['suspended_until' => $until]);

        Interest::query()
            ->active()
            ->where(fn (Builder $q) => $q->where('sender_id', $user->id)->orWhere('receiver_id', $user->id))
            ->where('status', Interest::STATUS_LANJUT)
            ->update(['status' => Interest::STATUS_JEDA]);

        AuditLog::record($request->user(), 'user.suspended', "menangguhkan akun selama {$data['days']} hari:", $user, [
            'reason' => $data['reason'], 'days' => (int) $data['days'],
        ]);

        $user->notify(new AccountModerationNotification(
            category: 'sanction',
            action: 'user.suspended',
            title: "Akun Ditangguhkan ({$data['days']} Hari)",
            body: "Akun Anda ditangguhkan hingga {$until->locale('id')->translatedFormat('d M Y')}. Alasan: {$data['reason']}",
            url: route('brandykeun.safety.index', [], false),
        ));

        return $this->toastBack("Akun {$user->name} ditangguhkan {$data['days']} hari.");
    }

    public function ban(Request $request, User $user): RedirectResponse
    {
        $this->ensureParticipant($user);
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:1000']], $this->messages());

        $user->update(['is_blocked' => true]);

        $activeIds = Interest::query()
            ->active()
            ->where(fn (Builder $q) => $q->where('sender_id', $user->id)->orWhere('receiver_id', $user->id))
            ->pluck('id');

        if ($activeIds->isNotEmpty()) {
            Interest::query()->whereIn('id', $activeIds)->update([
                'status' => Interest::STATUS_BERHENTI,
                'end_type' => Interest::END_TERMINATED,
                'end_reason' => 'Akun diblokir oleh moderator.',
                'ended_by' => $request->user()->id,
                'ended_at' => now(),
            ]);
            ChatRoom::query()->whereIn('interest_id', $activeIds)->update(['status' => 'blocked']);
        }

        AuditLog::record($request->user(), 'user.banned', 'memblokir permanen akun', $user, ['reason' => $data['reason']]);

        $user->notify(new AccountModerationNotification(
            category: 'sanction',
            action: 'user.banned',
            title: 'Akun Diblokir Permanen',
            body: "Akun Anda diblokir oleh moderator. Alasan: {$data['reason']}",
            url: route('brandykeun.safety.index', [], false),
        ));

        return $this->toastBack("Akun {$user->name} telah diblokir permanen.");
    }

    public function restore(Request $request, User $user): RedirectResponse
    {
        $this->ensureParticipant($user);
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:1000']], $this->messages());

        $user->update([
            'is_blocked' => false,
            'suspended_until' => null,
        ]);

        AuditLog::record($request->user(), 'user.restored', 'memulihkan akses akun', $user, ['reason' => $data['reason']]);

        $user->notify(new AccountModerationNotification(
            category: 'sanction',
            action: 'user.restored',
            title: 'Akun Dipulihkan',
            body: "Sanksi pada akun Anda telah dicabut. Catatan moderator: {$data['reason']}",
            url: route(AccountProgress::homeRoute($user), [], false),
        ));

        return $this->toastBack("Akses akun {$user->name} telah dipulihkan.");
    }

    /* ------------------------------------------------------------------ */

    /** @return array{q: string, status: string, gender: string, wali: string} */
    private function filters(Request $request): array
    {
        $pick = fn (string $key, array $allowed) => in_array($request->query($key), $allowed, true) ? $request->query($key) : 'all';

        return [
            'q' => trim((string) $request->query('q', '')),
            'status' => $pick('status', ['active', 'review', 'warning', 'suspended', 'banned']),
            'gender' => $pick('gender', ['ikhwan', 'akhwat']),
            'wali' => $pick('wali', ['verified', 'unverified']),
        ];
    }

    private function query(array $filters): Builder
    {
        $now = now();
        $notSanctioned = fn (Builder $q) => $q->where('is_blocked', false)
            ->where(fn (Builder $s) => $s->whereNull('suspended_until')->orWhere('suspended_until', '<=', $now));

        return User::participants()
            ->with(['kycVerifications' => fn ($q) => $q->whereNull('test_gender')->latest('id')])
            ->when($filters['q'] !== '', function (Builder $q) use ($filters) {
                $term = $filters['q'];
                $id = (int) preg_replace('/\D/', '', $term);
                $q->where(fn (Builder $w) => $w->where('name', 'like', "%{$term}%")
                    ->orWhere('email', 'like', "%{$term}%")
                    ->orWhere('location', 'like', "%{$term}%")
                    ->when($id > 0, fn (Builder $x) => $x->orWhere('id', $id)));
            })
            ->when($filters['gender'] !== 'all', fn (Builder $q) => $q->where('gender', User::PANEL_GENDER[$filters['gender']]))
            ->when($filters['status'] === 'banned', fn (Builder $q) => $q->where('is_blocked', true))
            ->when($filters['status'] === 'suspended', fn (Builder $q) => $q->where('is_blocked', false)->where('suspended_until', '>', $now))
            ->when($filters['status'] === 'review', fn (Builder $q) => $notSanctioned($q)->where('is_verified', false))
            ->when($filters['status'] === 'warning', fn (Builder $q) => $notSanctioned($q)->where('is_verified', true)->where('warning_count', '>', 0))
            ->when($filters['status'] === 'active', fn (Builder $q) => $notSanctioned($q)->where('is_verified', true)->where('warning_count', 0))
            ->when($filters['wali'] !== 'all', function (Builder $q) use ($filters) {
                $hasWali = fn (Builder $query) => $query
                    ->whereExists(fn ($sub) => $sub->selectRaw('1')->from('interests')
                        ->where(fn ($w) => $w->whereColumn('interests.sender_id', 'users.id')->whereNotNull('interests.sender_guardian_approved_at'))
                        ->orWhere(fn ($w) => $w->whereColumn('interests.receiver_id', 'users.id')->whereNotNull('interests.receiver_guardian_approved_at')))
                    ->orWhereExists(fn ($sub) => $sub->selectRaw('1')->from('guardians')
                        ->whereColumn('guardians.ward_user_id', 'users.id'))
                    ->orWhereExists(fn ($sub) => $sub->selectRaw('1')->from('pendamping_associations')
                        ->whereColumn('pendamping_associations.participant_id', 'users.id'));

                if ($filters['wali'] === 'verified') {
                    $q->where($hasWali);
                } else {
                    $q->whereNot($hasWali);
                }
            });
    }

    /** @return list<array<string, string>> */
    private function stats(): array
    {
        $base = fn () => User::participants();
        $total = $base()->count();
        $pct = fn (int $n) => $total === 0 ? '0%' : number_format($n / $total * 100, 1).'%';
        $ikhwan = $base()->where('gender', 'male')->count();
        $akhwat = $base()->where('gender', 'female')->count();
        $active = $this->query(['q' => '', 'status' => 'active', 'gender' => 'all', 'wali' => 'all'])->count();
        $sanctioned = $base()->where(fn ($q) => $q->where('is_blocked', true)->orWhere('suspended_until', '>', now()))->count();
        $pairs = Interest::where('status', 'LANJUT')->where(fn ($q) => $q->whereNull('stage')->orWhere('stage', '!=', 'akad'))->count();

        return [
            ['label' => 'Total Terdaftar', 'value' => number_format($total), 'note' => '+'.$base()->where('created_at', '>=', now()->subWeek())->count().' pekan ini', 'icon' => 'users', 'tone' => 'plain'],
            ['label' => 'Ikhwan', 'value' => number_format($ikhwan), 'note' => $pct($ikhwan), 'icon' => 'male', 'tone' => 'green'],
            ['label' => 'Akhwat', 'value' => number_format($akhwat), 'note' => $pct($akhwat), 'icon' => 'female', 'tone' => 'amber'],
            ['label' => 'Akun Aktif', 'value' => number_format($active), 'note' => $pct($active), 'icon' => 'check', 'tone' => 'green'],
            ['label' => "Proses Ta'aruf", 'value' => number_format($pairs * 2), 'note' => "{$pairs} Pasang", 'icon' => 'chat', 'tone' => 'green'],
            ['label' => 'Ditangguhkan', 'value' => number_format($sanctioned), 'note' => 'Tinjauan', 'icon' => 'gavel', 'tone' => 'red'],
        ];
    }

    /** @return array<string, mixed> */
    private function present(User $user): array
    {
        $kyc = $user->kycVerifications->first();
        $kycStatus = match ($kyc?->status) {
            'approved' => ['verified', 'KYC Terverifikasi'],
            'pending' => ['pending', 'Pending Review KTP'],
            'reupload' => ['rejected', 'Diminta Unggah Ulang'],
            'rejected' => ['rejected', 'KYC Ditolak'],
            default => ['pending', 'Belum Mengirim KYC'],
        };

        $interest = Interest::with(['sender', 'receiver', 'chatRoom'])
            ->where(fn ($q) => $q->where('sender_id', $user->id)->orWhere('receiver_id', $user->id))
            ->latest('id')->first();
        $isSender = $interest?->sender_id === $user->id;
        $waliOk = ($interest && ($isSender ? $interest->sender_guardian_approved_at : $interest->receiver_guardian_approved_at))
            || Guardian::where('ward_user_id', $user->id)->exists()
            || PendampingAssociation::where('participant_id', $user->id)->exists();

        $status = $user->accountStatus();
        $account = match ($status) {
            'active' => 'Aktif Penuh',
            'review' => 'Menunggu Review',
            'warning' => "Peringatan {$user->warning_count}x",
            'suspended' => 'Suspend s/d '.$user->suspended_until->locale('id')->translatedFormat('d M'),
            'banned' => 'Diblokir',
        };

        $taaruf = match (true) {
            $status === 'banned' || $status === 'suspended' => ['title' => "Akses Ta'aruf Dicabut", 'subtitle' => 'Akun sedang disanksi', 'tone' => 'danger'],
            $interest === null => ['title' => 'Belum Memulai', 'subtitle' => null, 'tone' => 'muted'],
            $interest->status !== 'LANJUT' => ['title' => $interest->status === 'JEDA' ? "Ta'aruf Dijeda" : "Ta'aruf Berhenti", 'subtitle' => null, 'tone' => 'muted'],
            ($room = $interest->chatRoom) !== null => ['title' => ($isSender ? $interest->receiver : $interest->sender)->name, 'subtitle' => "Ruang Ta'aruf #TR-{$room->id}", 'tone' => 'room'],
            default => ['title' => 'Tukar Biodata', 'subtitle' => 'Menunggu persetujuan nazhar', 'tone' => 'plain'],
        };

        $lastLog = AuditLog::where('subject_type', $user->getMorphClass())->where('subject_id', $user->id)->latest('id')->first();

        return [
            'id' => $user->id,
            'code' => 'Z-'.$user->id,
            'name' => $user->name,
            'gender' => $user->panelGender(),
            'age' => (int) $user->age,
            'city' => $user->location,
            'kyc' => ['status' => $kycStatus[0], 'label' => $kycStatus[1]],
            'wali' => $waliOk ? ['status' => 'verified', 'label' => 'Wali Terverifikasi'] : ['status' => 'unverified', 'label' => 'Wali Belum Terverifikasi'],
            'account' => ['status' => $status, 'label' => $account],
            'taaruf' => $taaruf,
            'registered' => $user->created_at->locale('id')->translatedFormat('d M Y'),
            'lastSeen' => 'Diperbarui '.$user->updated_at->locale('id')->diffForHumans(),
            'note' => $lastLog
                ? trim(($lastLog->actor?->name ?? 'Sistem').' '.$lastLog->description.' '.($lastLog->meta['reason'] ?? ''))
                : ($kyc?->review_note ?? 'Belum ada catatan peninjauan.'),
            'action' => $kyc?->status === 'pending' ? 'review' : 'detail',
        ];
    }

    private function ensureParticipant(User $user): void
    {
        abort_unless($user->isParticipant(), 403, 'Sanksi hanya dapat diberikan kepada peserta ta\'aruf.');
    }

    /** @return array<string, string> */
    private function messages(): array
    {
        return [
            'reason.required' => 'Alasan sanksi wajib diisi.',
            'reason.min' => 'Alasan sanksi minimal 5 karakter.',
            'days.required' => 'Lama penangguhan wajib diisi.',
            'days.min' => 'Lama penangguhan minimal 1 hari.',
            'days.max' => 'Lama penangguhan maksimal 90 hari.',
        ];
    }
}
