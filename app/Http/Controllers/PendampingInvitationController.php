<?php

namespace App\Http\Controllers;

use App\Models\PendampingInvitation;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use App\Support\PendampingInvitationEligibility;
use App\Support\PendampingRedemptionAccountContext;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Message;
use Illuminate\Mail\Transport\ArrayTransport;
use Illuminate\Mail\Transport\LogTransport;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use SensitiveParameter;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mailer\Transport\RoundRobinTransport;
use Throwable;

class PendampingInvitationController extends Controller
{
    private const EMAIL_RULES = ['bail', 'required', 'string', 'max:255', 'email'];

    private const VERSION_RULES = ['required', 'string', 'regex:/\A[0-9a-f]{64}\z/'];

    public function __construct(private readonly PendampingInvitationCredentials $credentials) {}

    public function manage(Request $request): Response
    {
        $participant = $this->participant($request);
        Inertia::encryptHistory();

        $response = Inertia::render('pendamping/manage-invitation', [
            'accountContext' => (string) $participant->id,
        ])->toResponse($request);
        $response->headers->set('Cache-Control', 'private, no-store');
        $response->headers->set('Referrer-Policy', 'no-referrer');

        return $response;
    }

    public function show(Request $request): JsonResponse
    {
        $invitation = $this->participant($request)->pendampingInvitation()->first();

        return $this->reply([
            'status' => $invitation?->status() ?? 'none',
            'invitation' => $invitation === null ? null : $this->details($invitation),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        [$invitation, $email, $method, $code] = $this->mutate($request, function (User $participant) use ($request): array {
            $request->validate([
                'recipient_email' => self::EMAIL_RULES,
                'method' => ['required', 'string', 'in:code,email'],
            ]);

            $invitation = $participant->pendampingInvitation()->first();
            $createdAt = now('UTC')->startOfSecond();
            abort_if($invitation?->expires_at->isAfter($createdAt), 409, 'Cancel the outstanding invitation before issuing another.');

            $email = $request->string('recipient_email')->trim()->lower()->toString();
            $code = $this->credentials->generate();
            $attributes = [
                'recipient_email_fingerprint' => $this->credentials->fingerprint($email),
                'credential_digest' => $this->credentials->digest($code),
                'created_at' => $createdAt,
                'expires_at' => $createdAt->addDays(7),
            ];

            if ($invitation === null) {
                $invitation = $participant->pendampingInvitation()->create($attributes);
            } else {
                $invitation->update($attributes);
            }

            return [$invitation, $email, $request->string('method')->toString(), $code];
        });

        return $this->issued($invitation, $email, $code, $method === 'email', 201);
    }

    public function retry(Request $request): JsonResponse
    {
        [$invitation, $email, $code] = $this->mutate($request, function (User $participant) use ($request): array {
            $request->validate([
                'recipient_email' => self::EMAIL_RULES,
                'version' => self::VERSION_RULES,
            ]);

            $invitation = $this->current($participant, $request->string('version')->toString());
            $email = $request->string('recipient_email')->trim()->lower()->toString();
            abort_unless(
                hash_equals($invitation->recipient_email_fingerprint, $this->credentials->fingerprint($email)),
                422,
                'Enter the same recipient email used to issue the invitation.',
            );

            $code = $this->credentials->generate();
            $invitation->update(['credential_digest' => $this->credentials->digest($code)]);

            return [$invitation, $email, $code];
        });

        return $this->issued($invitation, $email, $code, true, 200);
    }

    public function destroy(Request $request): JsonResponse
    {
        $this->mutate($request, function (User $participant) use ($request): void {
            $request->validate(['version' => self::VERSION_RULES]);
            $this->current($participant, $request->string('version')->toString())->delete();
        });

        return $this->reply(['status' => 'none', 'invitation' => null]);
    }

    private function participant(Request $request, bool $lock = false): User
    {
        $account = $request->user();
        abort_unless($account instanceof User, 403, 'This account cannot manage Pendamping invitations.');

        PendampingRedemptionAccountContext::ensureMatches($request, $account);

        $query = User::query()->whereKey($account->id);
        if ($lock) {
            $query->lockForUpdate();
        }

        $participant = $query->firstOrFail();
        abort_unless(PendampingInvitationEligibility::permits($participant, 'user'), 403, 'This account cannot manage Pendamping invitations.');

        return $participant;
    }

    private function current(User $participant, string $version): PendampingInvitation
    {
        $invitation = $participant->pendampingInvitation()->first();
        abort_if(
            $invitation === null || ! $invitation->expires_at->isFuture()
                || ! hash_equals($this->credentials->version($invitation->credential_digest), $version),
            409,
            'The invitation changed or expired. Refresh its status.',
        );

        return $invitation;
    }

    /**
     * @template T
     *
     * @param  Closure(User): T  $callback
     * @return T
     */
    private function mutate(Request $request, Closure $callback): mixed
    {
        try {
            // The account row serializes MySQL writers, including when no invitation exists.
            // SQLite rejects competing writes from stale snapshots and Laravel retries the transaction.
            return DB::transaction(fn () => $callback($this->participant($request, lock: true)), 3);
        } catch (QueryException) {
            abort(503, 'The invitation could not be updated. Refresh its status and try again.');
        }
    }

    private function issued(
        PendampingInvitation $invitation,
        #[SensitiveParameter] string $email,
        #[SensitiveParameter] string $code,
        bool $sendEmail,
        int $status,
    ): JsonResponse {
        $delivery = 'not_requested';
        if ($sendEmail) {
            $delivery = $this->deliver($email, $code) ? 'sent' : 'failed';
        }

        return $this->reply([
            'status' => 'outstanding',
            'invitation' => $this->details($invitation),
            'code' => $code,
            'delivery' => $delivery,
        ], $status);
    }

    private function deliver(#[SensitiveParameter] string $email, #[SensitiveParameter] string $code): bool
    {
        try {
            $mailer = Mail::mailer();
            $transport = $mailer->getSymfonyTransport();
            // The default log mailer and composite mailers can write message bodies to logs.
            if ($transport instanceof LogTransport || $transport instanceof RoundRobinTransport
                || ($transport instanceof ArrayTransport && ! app()->environment(['local', 'testing']))) {
                return false;
            }

            $entry = rtrim(Config::string('app.url'), '/').route('pendamping.invitation.entry', absolute: false);

            return $mailer->raw(
                "Open your Pendamping invitation: $entry#code=$code\n\nYou can also enter the code manually: $code\n\nSign in and confirm your email before accepting. Keep this code private.",
                fn (Message $message) => $message->to($email)->subject('Zawjan Pendamping invitation'),
            ) !== null;
        } catch (Throwable) {
            // A transport exception can contain the message body or recipient.
            return false;
        }
    }

    /** @return array{version: string, created_at: string, expires_at: string} */
    private function details(PendampingInvitation $invitation): array
    {
        return [
            'version' => $this->credentials->version($invitation->credential_digest),
            'created_at' => $invitation->created_at->toIso8601String(),
            'expires_at' => $invitation->expires_at->toIso8601String(),
        ];
    }

    /** @param array<string, mixed> $payload */
    private function reply(array $payload, int $status = 200): JsonResponse
    {
        return response()->json($payload, $status, ['Cache-Control' => 'private, no-store']);
    }
}
