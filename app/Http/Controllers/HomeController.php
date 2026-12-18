<?php

namespace App\Http\Controllers;

use App\Actions\Cv\CvVisibilityPreferences;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Http\Responses\PrivateInertiaPage;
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
        $policies = RegistrationPolicies::available() ? RegistrationPolicies::current() : [];
        $documents = [];
        foreach ($policies as $identifier => $policy) {
            $documents[] = [
                'title' => RegistrationPolicies::DOCUMENTS[$identifier],
                'url' => $policy['url'],
                'status' => $policy['status'],
            ];
        }

        $props = [
            'canRegister' => Features::enabled(Features::registration()) && $policies !== [],
            'documents' => $documents,
        ];

        if ($request->user() !== null) {
            return PrivateInertiaPage::render($request, 'welcome', $props);
        }

        return Inertia::render('welcome', $props);
    }

    public function onboarding(Request $request): HttpResponse
    {
        $owner = $request->user();
        $role = $owner->accountRole();
        abort_unless($role === 'candidate' || $role === 'guardian', 403);

        $canEditCv = $owner->hasVerifiedEmail() && EnsurePrivateCvAuthor::allows($owner);

        return PrivateInertiaPage::render($request, 'onboarding', [
            'testIdentity' => $owner->testIdentityStatus(),
            'progress' => $this->progress($owner, $role, $canEditCv),
        ]);
    }

    public function dashboard(Request $request, CvVisibilityPreferences $visibility): HttpResponse
    {
        $owner = $request->user();
        $role = $owner->accountRole();
        $canEditCv = EnsurePrivateCvAuthor::allows($owner);

        return PrivateInertiaPage::render($request, 'dashboard', [
            'canEditCv' => $canEditCv,
            'canRestrictCv' => ! $canEditCv && $visibility->canRestrictExisting($owner),
            'testIdentity' => $owner->testIdentityStatus(),
            'progress' => $role === 'candidate' || $role === 'guardian' ? $this->progress($owner, $role, $canEditCv) : null,
        ]);
    }

    /**
     * @param  'candidate'|'guardian'  $role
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

        if ($role === 'guardian') {
            return $account + [
                'assignmentCount' => $canManagePendamping ? $owner->pendampingAssignments()->count() : null,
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
            'association' => $canManagePendamping
                ? ($owner->pendampingAssociation()->first()?->eligibilityStatus() ?? 'none')
                : 'unavailable',
        ];
    }
}
