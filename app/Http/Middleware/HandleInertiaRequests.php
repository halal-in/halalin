<?php

namespace App\Http\Middleware;

use App\Http\Controllers\NotificationController;
use App\Support\AccountProgress;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'emailConfirmed' => $request->user()->hasVerifiedEmail(),
                    'homeUrl' => route(AccountProgress::homeRoute($request->user()), [], false),
                    'is_verified' => $request->user()->is_verified,
                    'is_blocked' => $request->user()->is_blocked,

                    'role' => $request->user()->role ? [
                        'id' => $request->user()->role->id,
                        'name' => $request->user()->role->name,
                    ] : null,
                ] : null,
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'notifications' => fn () => $this->notifications($request),
            'publicFontLinks' => Inertia::always(fn () => $this->publicFontLinks($request)),
        ];
    }

    /** @return array{unreadCount: int, items: list<array<string, mixed>>}|null */
    private function notifications(Request $request): ?array
    {
        $user = $request->user();
        if (! $user) {
            return null;
        }

        $items = $user->unreadNotifications()
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn ($n) => [
                'id' => $n->id,
                'category' => $n->data['category'] ?? 'system',
                'action' => $n->data['action'] ?? '',
                'title' => $n->data['title'] ?? 'Notifikasi',
                'body' => $n->data['body'] ?? '',
                'url' => NotificationController::normalizeUrl($n->data['url'] ?? null),
                'read' => false,
                'createdAt' => $n->created_at?->locale('id')->diffForHumans() ?? '',
            ])
            ->all();

        return [
            'unreadCount' => $user->unreadNotifications()->count(),
            'items' => $items,
        ];
    }

    /** @return list<string> */
    private function publicFontLinks(Request $request): array
    {
        if ($request->user()
            || $request->routeIs('cv.edit', 'pendamping.invitation.entry')
            || ($request->routeIs('register') && $request->boolean('invited'))) {
            return [];
        }

        return [
            '<link data-inertia="font-preconnect" rel="preconnect" href="https://fonts.googleapis.com">',
            '<link data-inertia="font-static-preconnect" rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
            '<link data-inertia="font-stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..900;1,400..900&amp;family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&amp;display=swap" rel="stylesheet">',
        ];
    }
}
