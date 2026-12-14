<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    $this->inertiaHeaders = [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()) ?? '',
        'X-Requested-With' => 'XMLHttpRequest',
    ];
});

test('authenticated welcome responses encrypt history and disallow caching and referrers', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $this->get(route('home'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('auth.user.email', $user->email)
            ->where('publicFontLinks', []))
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer');

    $this->get(route('home'), $this->inertiaHeaders)->assertOk()
        ->assertJsonPath('component', 'welcome')
        ->assertJsonPath('props.auth.user.email', $user->email)
        ->assertJsonPath('props.publicFontLinks', [])
        ->assertJsonPath('encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer');
});

test('guest welcome responses retain public history and font links', function () {
    $html = $this->get(route('home'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('auth.user', null))
        ->assertViewHas('page', fn (array $page): bool => ! isset($page['encryptHistory']))
        ->assertSee('https://fonts.googleapis.com');

    $inertia = $this->get(route('home'), $this->inertiaHeaders)->assertOk()
        ->assertJsonPath('component', 'welcome')
        ->assertJsonPath('props.auth.user', null)
        ->assertJsonMissingPath('encryptHistory');

    expect($html->headers->hasCacheControlDirective('no-store'))->toBeFalse()
        ->and($inertia->headers->hasCacheControlDirective('no-store'))->toBeFalse();
});
