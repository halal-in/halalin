<?php

use App\Models\Role;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('a confirmed pre-KYC participant receives a private invitation page without invitation data in its props', function () {
    $this->withoutVite();
    $participant = User::factory()->create(['is_verified' => false]);

    $code = $this->actingAs($participant)->postJson(route('pendamping.invitation.store'), [
        'recipient_email' => 'recipient@example.test',
        'method' => 'code',
    ])->assertCreated()->json('code');

    $this->get(route('pendamping.manage'))
        ->assertOk()
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertDontSee($code)
        ->assertInertia(fn (Assert $page) => $page
            ->component('pendamping/manage-invitation')
            ->where('accountContext', (string) $participant->id)
            ->missing('invitation')
            ->missing('code')
            ->missing('delivery'));
});

test('the participant invitation page uses the ordinary sign-in and confirmation redirects', function () {
    $url = route('pendamping.manage');

    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs(User::factory()->unverified()->create())
        ->get($url)
        ->assertRedirect(route('verification.notice'));
});

test('the invitation page applies the existing participant eligibility rules', function (string $condition) {
    $account = User::factory()->create(match ($condition) {
        'role' => ['role_id' => Role::query()->where('name', 'guardian')->sole()->id],
        'blocked' => ['is_blocked' => true],
        'age' => ['date_of_birth' => now()->subYears(18)->toDateString()],
    });

    $response = $this->actingAs($account)->get(route('pendamping.manage'));
    if ($condition === 'blocked') {
        $response->assertRedirect(route('login'));
        $this->assertGuest();
    } else {
        $response->assertForbidden();
    }
})->with(['role', 'blocked', 'age']);
