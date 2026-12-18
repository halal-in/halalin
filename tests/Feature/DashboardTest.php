<?php

use App\Models\Role;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

test('authenticated users can visit the dashboard', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $response = $this->get(route('dashboard'));
    $response->assertOk();
});

test('an unconfirmed participant can view onboarding without unlocking protected steps', function () {
    $this->get(route('onboarding'))->assertRedirect(route('login'));

    $owner = User::factory()->unverified()->candidate()->create(['is_verified' => true]);
    $this->actingAs($owner)->get(route('dashboard'))->assertRedirect(route('verification.notice'));
    $this->get(route('onboarding'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('onboarding')
        ->where('progress', [
            'role' => 'candidate',
            'emailConfirmed' => false,
            'profileComplete' => null,
            'privateCv' => 'unavailable',
            'cvPublished' => false,
            'invitation' => 'unavailable',
            'association' => 'unavailable',
        ]));
});

test('participant summaries reflect owner data without exposing private module details', function () {
    $owner = User::factory()->create(['date_of_birth' => null, 'is_verified' => true]);
    $pendamping = User::factory()->create([
        'name' => 'Private counterpart sentinel',
        'role_id' => Role::query()->where('name', 'guardian')->sole()->id,
    ]);

    $this->actingAs($owner)->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress.profileComplete', false)
        ->where('progress.privateCv', 'not_started')
        ->where('progress.invitation', 'none')
        ->where('progress.association', 'none'));

    $owner->update(['date_of_birth' => '1996-03-16']);
    $owner->cvDraft()->create(['answers' => ['about' => 'Private draft sentinel'], 'lock_version' => 1]);
    $invitation = $owner->pendampingInvitation()->create([
        'recipient_email_fingerprint' => str_repeat('a', 64),
        'credential_digest' => str_repeat('b', 64),
        'created_at' => now()->subDay(),
        'expires_at' => now()->addDay(),
    ]);

    $this->get(route('onboarding'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress.profileComplete', true)
        ->where('progress.privateCv', 'saved')
        ->where('progress.invitation', 'outstanding')
        ->where('progress.association', 'none'));
    $invitation->update(['expires_at' => now()->subSecond()]);
    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress.invitation', 'expired'));

    $invitation->delete();
    $owner->pendampingAssociation()->create(['pendamping_id' => $pendamping->id, 'accepted_at' => now()]);

    foreach (['dashboard', 'onboarding'] as $route) {
        $response = $this->get(route($route))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('progress', [
                'role' => 'candidate',
                'emailConfirmed' => true,
                'profileComplete' => true,
                'privateCv' => 'saved',
                'cvPublished' => false,
                'invitation' => 'none',
                'association' => 'pending_eligibility',
            ])
            ->missing('auth.progress')
            ->missing('auth.user.date_of_birth')
            ->missing('auth.user.phone_number'));

        $response->assertViewHas('page.encryptHistory', true)
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertDontSee('Private draft sentinel')->assertDontSee('Private counterpart sentinel')
            ->assertDontSee(str_repeat('b', 64));
        expect($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    }

    $this->actingAs($pendamping)->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress.role', 'guardian')
        ->where('progress.assignmentCount', 1)
        ->missing('progress.privateCv')
        ->missing('progress.invitation'));

    $this->actingAs(User::factory()->create(['role_id' => $pendamping->role_id, 'date_of_birth' => now()->subYears(17)->toDateString()]))
        ->get(route('onboarding'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress.role', 'guardian')
        ->where('progress.assignmentCount', null));
});

test('other account roles retain dashboard access without participant or pendamping onboarding', function () {
    $role = Role::query()->create(['name' => 'dashboard_test_role']);
    $this->actingAs(User::factory()->create(['role_id' => $role->id]));

    $this->get(route('dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('progress', null)
        ->where('canEditCv', false)
        ->where('canRestrictCv', false));
    $this->get(route('onboarding'))->assertForbidden();
});

test('sanctioned accounts are signed out before onboarding', function () {
    $this->actingAs(User::factory()->create(['is_blocked' => true]))
        ->get(route('onboarding'))->assertRedirect(route('login'));
    $this->assertGuest();
});
