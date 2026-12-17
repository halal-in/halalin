<?php

namespace App\Http\Responses;

use App\Domain\Directory\DirectoryEligibility;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Models\User;
use App\Support\PendampingInvitationEligibility;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class LoginResponse implements LoginResponseContract, TwoFactorLoginResponse
{
    public function toResponse($request): Response
    {
        if ($request->wantsJson()) {
            return $request->routeIs('two-factor.login.store')
                ? response()->json('', 204)
                : response()->json(['two_factor' => false]);
        }

        $user = $request->user();
        $intended = $request->session()->pull('url.intended');
        if (is_string($intended) && $this->canReturnTo($request, $user, $intended)) {
            return redirect()->to($intended);
        }

        if (! $user->isParticipant()) {
            return redirect()->to(Fortify::redirects('login'));
        }

        return redirect()->route(app(DirectoryEligibility::class)->canView($user)
            ? 'directory.index'
            : 'onboarding');
    }

    /** Filter browser destinations only. Resource authorization stays on the destination route. */
    private function canReturnTo(Request $request, User $user, string $url): bool
    {
        if (! str_starts_with($url, $request->root().'/')) {
            return false;
        }

        try {
            $route = Route::getRoutes()->match(Request::create($url, 'GET'));
        } catch (HttpExceptionInterface) {
            return false;
        }

        if ($route->named('verification.verify')) {
            return (string) $route->parameter('id') === (string) $user->id;
        }
        if ($route->named('pendamping.invitation.entry')) {
            return $user->accountRole() === 'guardian';
        }
        if ($route->named('profile.edit', 'onboarding')) {
            return $user->isParticipant() || $user->accountRole() === 'guardian';
        }
        if (! $user->hasVerifiedEmail()) {
            return $route->named('verification.notice');
        }

        return match (true) {
            $route->named('directory.*') => $user->isParticipant() && app(DirectoryEligibility::class)->canView($user),
            $route->named('pengajuan.*', 'taaruf.index') => $user->isParticipant(),
            $route->named('guardian.portal') => $user->accountRole() === 'guardian',
            $route->named('cv.edit') => EnsurePrivateCvAuthor::allows($user),
            $route->named('pendamping.manage') => PendampingInvitationEligibility::permits($user, 'candidate'),
            $route->named('pendamping.management') => in_array($user->accountRole(), ['candidate', 'guardian'], true)
                && PendampingInvitationEligibility::permits($user, $user->accountRole()),
            $route->named('brandykeun.kyc.show', 'brandykeun.privacy.index', 'brandykeun.safety.index',
                'brandykeun.reports.create', 'chat') => in_array($user->accountRole(), ['candidate', 'guardian'], true),
            default => $route->named('dashboard', 'security.edit', 'appearance.edit'),
        };
    }
}
