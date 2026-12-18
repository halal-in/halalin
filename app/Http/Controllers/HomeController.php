<?php

namespace App\Http\Controllers;

use App\Actions\Cv\CvVisibilityPreferences;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Http\Responses\PrivateInertiaPage;
use App\Support\AccountProgress;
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
        $progress = AccountProgress::for($owner);
        abort_unless($progress !== null, 403);

        return PrivateInertiaPage::render($request, 'onboarding', [
            'testIdentity' => $owner->testIdentityStatus(),
            'progress' => $progress,
        ]);
    }

    public function dashboard(Request $request, CvVisibilityPreferences $visibility): HttpResponse
    {
        $owner = $request->user();
        $canEditCv = EnsurePrivateCvAuthor::allows($owner);

        return PrivateInertiaPage::render($request, 'dashboard', [
            'canEditCv' => $canEditCv,
            'canRestrictCv' => ! $canEditCv && $visibility->canRestrictExisting($owner),
            'testIdentity' => $owner->testIdentityStatus(),
            'progress' => AccountProgress::for($owner),
        ]);
    }
}
