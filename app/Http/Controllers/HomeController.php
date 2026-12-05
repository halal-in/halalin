<?php

namespace App\Http\Controllers;

use App\Actions\Cv\CvVisibilityPreferences;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Models\User;
use App\Support\PendampingInvitationEligibility;
use App\Support\RegistrationPolicies;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class HomeController extends Controller
{
    public function welcome(Request $request): Response|HttpResponse
    {
        $props = [
            'canRegister' => Features::enabled(Features::registration()) && RegistrationPolicies::available(),
        ];

        if ($request->user() !== null) {
            return $this->privatePage($request, 'welcome', $props);
        }

        return Inertia::render('welcome', $props);
    }

    public function onboarding(Request $request): HttpResponse
    {
        $owner = $request->user();
        $role = $owner->role?->name;
        abort_unless($role === 'user' || $role === 'wali', 403);

        $canEditCv = $owner->hasVerifiedEmail() && EnsurePrivateCvAuthor::allows($owner);

        return $this->privatePage($request, 'onboarding', [
            'progress' => $this->progress($owner, $role, $canEditCv),
        ]);
    }

    public function dashboard(Request $request, CvVisibilityPreferences $visibility): HttpResponse
    {
        $owner = $request->user();
        $role = $owner->role?->name;
        $canEditCv = EnsurePrivateCvAuthor::allows($owner);

        return $this->privatePage($request, 'dashboard', [
            'canEditCv' => $canEditCv,
            'canRestrictCv' => ! $canEditCv && $visibility->canRestrictExisting($owner),
            'progress' => $role === 'user' || $role === 'wali' ? $this->progress($owner, $role, $canEditCv) : null,
        ]);
    }

    /**
     * @param  'user'|'wali'  $role
     * @return array<string, bool|int|string|null>
     */
    private function progress(User $owner, string $role, bool $canEditCv): array
    {
        $emailConfirmed = $owner->hasVerifiedEmail();
        $canManagePendamping = PendampingInvitationEligibility::permits($owner, $role);
        $profileComplete = null;
        if ($emailConfirmed) {
            $profileComplete = collect($owner->requiredOnboardingProfileFields())
                ->every(fn (string $field): bool => filled($owner->getAttribute($field)));
        }

        $account = [
            'role' => $role,
            'emailConfirmed' => $emailConfirmed,
            'profileComplete' => $profileComplete,
        ];

        if ($role === 'wali') {
            return $account + [
                'pendingAssignments' => $canManagePendamping ? $owner->pendampingAssignments()->count() : null,
            ];
        }

        return $account + [
            'privateCv' => match (true) {
                ! $canEditCv => 'unavailable',
                $owner->cvDraft()->exists() => 'saved',
                default => 'not_started',
            },
            'invitation' => $canManagePendamping
                ? ($owner->pendampingInvitation()->first(['expires_at'])?->status() ?? 'none')
                : 'unavailable',
            'association' => match (true) {
                ! $canManagePendamping => 'unavailable',
                $owner->pendampingAssociation()->exists() => 'pending_eligibility',
                default => 'none',
            },
        ];
    }

    /** @param array<string, mixed> $props */
    private function privatePage(Request $request, string $page, array $props): HttpResponse
    {
        Inertia::encryptHistory();

        $response = Inertia::render($page, $props)->toResponse($request);
        $response->headers->add(['Cache-Control' => 'private, no-store', 'Referrer-Policy' => 'no-referrer']);

        return $response;
    }
}
