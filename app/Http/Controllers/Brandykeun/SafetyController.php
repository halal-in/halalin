<?php

namespace App\Http\Controllers\Brandykeun;

use App\Events\AdminModerationAlert;
use App\Http\Controllers\Controller;
use App\Models\ChatRoom;
use App\Models\Interest;
use App\Models\Message;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserReport;
use App\Services\Brandykeun\ActivePendampingResolver;
use App\Services\Brandykeun\SafetyService;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SafetyController extends Controller
{
    public function __construct(
        private readonly SafetyService $safetyService,
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $blockedUsers = UserBlock::with('blocked')
            ->where('blocker_id', $user->id)
            ->latest()
            ->get()
            ->map(fn (UserBlock $block) => [
                'id' => $block->id,
                'blockedUserId' => $block->blocked_id,
                'name' => $block->blocked?->name ?? 'Pengguna',
                'reason' => $block->reason,
                'blockedAt' => $block->created_at?->locale('id')->translatedFormat('d M Y, H:i'),
            ])
            ->values()
            ->all();

        $reports = UserReport::with(['reported', 'chatRoom'])
            ->where('reporter_id', $user->id)
            ->latest()
            ->get()
            ->map(fn (UserReport $report) => [
                'id' => $report->id,
                'ticketCode' => 'REP-'.$report->id,
                'reportedName' => $report->reported?->name ?? 'Pengguna',
                'category' => $report->category ?? 'Lainnya',
                'otherReason' => $report->other_reason,
                'urgency' => $report->urgency,
                'status' => $report->status,
                'chatRoomId' => $report->chat_room_id,
                'hasAttachment' => $report->evidence_url !== null,
                'attachmentUrl' => $report->evidence_url && Storage::disk('local')->exists($report->evidence_url)
                    ? route('brandykeun.reports.evidence', $report)
                    : null,
                'createdAt' => $report->created_at?->locale('id')->translatedFormat('d M Y, H:i'),
            ])
            ->values()
            ->all();

        $activePartner = $this->resolveActivePartner($user);

        return Inertia::render('safety/index', [
            'activePartner' => $activePartner,
            'blockedUsers' => $blockedUsers,
            'reports' => $reports,
            'flash' => [
                'ticket' => $request->session()->get('ticket'),
                'success' => $request->session()->get('success'),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $roomId = $request->integer('ruang') ?: null;
        $requestedSubjectId = $request->integer('subjek') ?: null;

        $room = null;
        $roomMessages = [];
        $subjectUsers = collect();

        if ($roomId !== null) {
            $room = ChatRoom::with(['interest.sender', 'interest.receiver'])->findOrFail($roomId);
            Gate::authorize('view', $room);

            $roomMessages = Message::with('sender')
                ->where('room_id', $room->id)
                ->latest('id')
                ->limit(50)
                ->get()
                ->reverse()
                ->values()
                ->map(fn (Message $message) => [
                    'id' => $message->id,
                    'sender_id' => (int) $message->sender_id,
                    'sender_name' => $message->sender?->name ?? 'Pengguna',
                    'created_at' => $message->created_at?->toIso8601String(),
                    'time_label' => ($message->created_at?->format('H:i') ?? '').' WIB',
                    'content' => $message->content,
                    'is_encrypted' => (bool) $message->is_encrypted,
                    'iv' => $message->iv,
                    'key_version' => (int) ($message->key_version ?? 1),
                    'ciphertext_sha256' => $message->ciphertext_sha256,
                ])
                ->all();

            $memberIds = array_values(array_filter(
                $this->pendampingResolver->authorizedRoomMemberIds($room),
                fn (int $id) => $id !== (int) $user->id,
            ));

            if ($memberIds !== []) {
                $subjectUsers = User::with('role')
                    ->whereIn('id', $memberIds)
                    ->get();
            }
        } else {
            $candidateIds = $this->resolveEligibleProfileSubjectIds($user, $requestedSubjectId);

            if ($candidateIds !== []) {
                $subjectUsers = User::with('role')
                    ->whereIn('id', $candidateIds)
                    ->where('id', '!=', $user->id)
                    ->get();
            }
        }

        $eligibleSubjects = $subjectUsers->map(fn (User $subject) => [
            'id' => $subject->id,
            'name' => $subject->name,
            'roleLabel' => $this->formatRoleLabel($subject),
        ])->values()->all();

        $selectedSubjectId = null;
        if ($requestedSubjectId !== null && collect($eligibleSubjects)->contains('id', $requestedSubjectId)) {
            $selectedSubjectId = $requestedSubjectId;
        } elseif (count($eligibleSubjects) === 1) {
            $selectedSubjectId = $eligibleSubjects[0]['id'];
        }

        return Inertia::render('safety/report-new', [
            'categories' => SafetyService::CATEGORIES,
            'eligibleSubjects' => $eligibleSubjects,
            'selectedSubjectId' => $selectedSubjectId,
            'room' => $room ? [
                'id' => $room->id,
                'status' => $room->status,
                'label' => 'CHAT-'.$room->id,
            ] : null,
            'roomMessages' => $roomMessages,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'reported_id' => ['required', 'integer', 'exists:users,id', Rule::notIn([$user->id])],
            'category' => ['required', 'string', Rule::in(SafetyService::CATEGORIES)],
            'other_reason' => [
                Rule::requiredIf(fn () => $request->input('category') === 'Lainnya'),
                'nullable',
                'string',
                'max:100',
                function (string $attribute, mixed $value, Closure $fail) use ($request): void {
                    if ($request->input('category') !== 'Lainnya') {
                        return;
                    }

                    $raw = (string) $value;
                    if (preg_match('/[\r\n]/', $raw) === 1) {
                        $fail('Alasan lainnya harus berupa satu baris teks tanpa baris baru.');

                        return;
                    }

                    if (trim($raw) === '') {
                        $fail('Alasan lainnya wajib diisi.');
                    }
                },
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'reason' => ['nullable', 'string', 'max:2000'],
            'chat_room_id' => ['nullable', 'integer', 'exists:chat_rooms,id'],
            'evidence_messages' => ['nullable', 'array'],
            'evidence_messages.*.message_id' => ['required_with:evidence_messages', 'integer'],
            'evidence_messages.*.plaintext' => ['required_with:evidence_messages', 'string', 'max:4000'],
            'attachment' => ['nullable', 'image', 'max:5120'],
        ], [
            'reported_id.required' => 'Pilih pengguna yang ingin dilaporkan.',
            'reported_id.not_in' => 'Anda tidak dapat melaporkan akun Anda sendiri.',
            'category.required' => 'Pilih kategori pelanggaran.',
            'category.in' => 'Kategori laporan tidak valid.',
            'other_reason.required' => 'Alasan lainnya wajib diisi.',
            'other_reason.max' => 'Alasan lainnya maksimal 100 karakter.',
            'attachment.image' => 'Lampiran harus berupa file gambar.',
            'attachment.max' => 'Ukuran lampiran maksimal 5 MB.',
        ]);

        $report = $this->safetyService->submitReport(
            $user,
            $validated,
            $request->file('attachment'),
        );

        $ticket = 'REP-'.$report->id;

        rescue(
            fn () => broadcast(new AdminModerationAlert(
                type: 'report',
                title: "Laporan #{$ticket} ({$report->category})",
                body: 'Laporan baru masuk menunggu tinjauan moderator.',
                url: route('admin.reports', [], false),
            )),
            report: false,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Laporan #{$ticket} berhasil dikirim untuk ditinjau moderator.",
        ]);

        return redirect()
            ->route('brandykeun.safety.index')
            ->with('ticket', $ticket)
            ->with('success', "Laporan #{$ticket} berhasil dikirim.");
    }

    public function evidence(UserReport $report): StreamedResponse
    {
        /** @var User|null $webUser */
        $webUser = Auth::guard('web')->user();
        /** @var User|null $adminUser */
        $adminUser = Auth::guard('admin')->user();

        if ($adminUser !== null) {
            $adminUser->loadMissing('role.permissions');
        }

        $isReporter = $webUser !== null && (int) $webUser->id === (int) $report->reporter_id;
        $isAuthorizedModerator = $adminUser !== null
            && $adminUser->isModerator()
            && ! $adminUser->isSanctioned()
            && $adminUser->hasAdminPermission('reports');

        if (! $isReporter && ! $isAuthorizedModerator) {
            abort(403);
        }

        if (! $report->evidence_url || ! Storage::disk('local')->exists($report->evidence_url)) {
            abort(404);
        }

        $response = Storage::disk('local')->response(
            $report->evidence_url,
            basename($report->evidence_url),
            ['Cache-Control' => 'private, no-store'],
        );
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    public function block(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'blocked_id' => ['required', 'integer', 'exists:users,id', Rule::notIn([$user->id])],
            'reason' => ['nullable', 'string', 'max:255'],
        ], [
            'blocked_id.required' => 'Pilih pengguna yang akan diblokir.',
            'blocked_id.not_in' => 'Anda tidak dapat memblokir akun Anda sendiri.',
        ]);

        $blocked = User::query()->findOrFail((int) $validated['blocked_id']);

        $this->safetyService->blockUser($user, $blocked, $validated['reason'] ?? null);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Akun {$blocked->name} telah diblokir.",
        ]);

        return back()->with('success', "Akun {$blocked->name} telah diblokir.");
    }

    public function unblock(Request $request, User $user): RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        $this->safetyService->unblockUser($actor, $user->id);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Blokir terhadap {$user->name} telah dibuka.",
        ]);

        return back()->with('success', "Blokir terhadap {$user->name} telah dibuka.");
    }

    /**
     * @return array{
     *     id: int,
     *     name: string,
     *     chatRoomId: int|null,
     *     chatRoomStatus: string|null,
     *     isBlocked: bool,
     * }|null
     */
    private function resolveActivePartner(User $user): ?array
    {
        $interest = Interest::with(['sender', 'receiver', 'chatRoom'])
            ->active()
            ->where(function ($query) use ($user): void {
                $query->where('sender_id', $user->id)
                    ->orWhere(function ($sub) use ($user): void {
                        $sub->where('receiver_id', $user->id)
                            ->whereNotNull('receiver_approved_at');
                    });
            })
            ->latest()
            ->first();

        if ($interest === null) {
            return null;
        }

        $partner = (int) $interest->sender_id === (int) $user->id
            ? $interest->receiver
            : $interest->sender;

        if ($partner === null) {
            return null;
        }

        return [
            'id' => $partner->id,
            'name' => $partner->name,
            'chatRoomId' => $interest->chatRoom?->id,
            'chatRoomStatus' => $interest->chatRoom?->status,
            'isBlocked' => $this->safetyService->isBlockedBetween($user->id, $partner->id),
        ];
    }

    /**
     * @return list<int>
     */
    private function resolveEligibleProfileSubjectIds(User $user, ?int $requestedSubjectId): array
    {
        $ids = [];

        if ($requestedSubjectId !== null && $requestedSubjectId !== (int) $user->id) {
            $ids[] = $requestedSubjectId;
        }

        $wardIds = $this->pendampingResolver->wardUserIdsFor($user->id);
        $selfAndWards = array_values(array_unique(array_merge([$user->id], $wardIds)));

        $interests = Interest::query()
            ->where(function ($query) use ($selfAndWards): void {
                $query->whereIn('sender_id', $selfAndWards)
                    ->orWhereIn('receiver_id', $selfAndWards);
            })
            ->latest()
            ->limit(10)
            ->get(['sender_id', 'receiver_id']);

        foreach ($interests as $interest) {
            if (! in_array((int) $interest->sender_id, $selfAndWards, true)) {
                $ids[] = (int) $interest->sender_id;
            }
            if (! in_array((int) $interest->receiver_id, $selfAndWards, true)) {
                $ids[] = (int) $interest->receiver_id;
            }
        }

        return array_values(array_unique(array_filter($ids, fn (int $id) => $id > 0 && $id !== (int) $user->id)));
    }

    private function formatRoleLabel(User $subject): string
    {
        return match ($subject->role?->name) {
            'guardian' => 'Wali / Pendamping',
            'candidate' => 'Calon Ta\'aruf',
            default => 'Pengguna',
        };
    }
}
