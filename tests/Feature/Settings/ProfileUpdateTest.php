<?php

use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Auth;

test('profile settings use encrypted history and private response headers', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk()
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Referrer-Policy', 'no-referrer');
    expect($response->headers->hasCacheControlDirective('private'))->toBeTrue()
        ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();
});

test('profile information can be updated', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->withHeader('X-Account-Context', (string) $user->id)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('verification.notice'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->withHeader('X-Account-Context', (string) $user->id)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $user->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('user can delete their account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->withHeader('X-Account-Context', (string) $user->id)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->withHeader('X-Account-Context', (string) $user->id)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});

test('a current association prevents deletion while preserving the session and account records', function (string $role) {
    $participant = User::factory()->create();
    $pendamping = User::factory()->create(['role_id' => Role::query()->where('name', 'guardian')->sole()->id]);
    $account = $role === 'candidate' ? $participant : $pendamping;
    $account->load(['pendampingAssociation', 'pendampingAssignments']);
    Auth::login($account);
    $this->withHeader('X-Account-Context', (string) $account->id);
    $this->withSession(['account_marker' => 'still signed in']);
    $sessionId = session()->getId();
    $this->withCookie(config('session.cookie'), $sessionId);

    $assignment = $participant->pendampingAssociation()->create([
        'pendamping_id' => $pendamping->id, 'accepted_at' => now(),
    ]);
    $invitation = $participant->pendampingInvitation()->create([
        'credential_digest' => str_repeat('a', 64), 'recipient_email_fingerprint' => str_repeat('b', 64),
        'created_at' => now(), 'expires_at' => now()->addWeek(),
    ]);
    $draft = $participant->cvDraft()->create(['answers' => ['about' => 'Private draft'], 'lock_version' => 1]);
    $consent = $account->policyConsents()->create([
        'policy_identifier' => 'terms_of_service', 'policy_version' => 'v1', 'accepted_at' => now(),
    ]);

    $this->from(route('profile.edit'))->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertRedirect(route('profile.edit'))
        ->assertSessionHasErrors(['account' => 'Akun Anda tidak dapat dihapus selama masih terhubung dengan akun Pendamping Ta’aruf atau peserta.'])
        ->assertSessionHas('account_marker', 'still signed in')
        ->assertSessionHas(Auth::guard()->getName(), $account->id);
    $this->assertAuthenticatedAs($account);
    expect(session()->getId())->toBe($sessionId);
    $this->get(route('profile.edit'))->assertOk()->assertViewMissing('page.clearHistory');

    $this->assertModelExists($participant);
    $this->assertModelExists($pendamping);
    $this->assertModelExists($assignment);
    $this->assertModelExists($invitation);
    $this->assertModelExists($draft);
    $this->assertModelExists($consent);
})->with(['candidate', 'guardian']);

test('deleting an unassociated account invalidates the session and cascades its private records', function () {
    $account = User::factory()->create();
    Auth::login($account);
    $this->withHeader('X-Account-Context', (string) $account->id);
    $this->withSession(['account_marker' => 'clear after deletion']);
    $sessionId = session()->getId();
    $token = session()->token();
    $this->withCookie(config('session.cookie'), $sessionId);
    $draft = $account->cvDraft()->create(['answers' => ['about' => 'Private draft'], 'lock_version' => 1]);
    $publication = new CvPublication;
    $publication->user()->associate($account);
    $publication->desired_visibility = ['hobbies' => 'owner_only'];
    $publication->save();
    $consent = $account->policyConsents()->create([
        'policy_identifier' => 'terms_of_service', 'policy_version' => 'v1', 'accepted_at' => now(),
    ]);
    $invitation = $account->pendampingInvitation()->create([
        'credential_digest' => str_repeat('a', 64), 'recipient_email_fingerprint' => str_repeat('b', 64),
        'created_at' => now(), 'expires_at' => now()->addWeek(),
    ]);

    $this->delete(route('profile.destroy'), ['password' => 'password'])->assertRedirect(route('home'))
        ->assertSessionHasNoErrors()->assertSessionMissing('account_marker');
    $this->assertGuest();
    expect(session()->getId())->not->toBe($sessionId)->and(session()->token())->not->toBe($token);
    $this->withCookie(config('session.cookie'), session()->getId());
    $this->get(route('home'))->assertOk()->assertViewHas('page.clearHistory', true);
    $this->assertModelMissing($account);
    $this->assertModelMissing($draft);
    $this->assertModelMissing($publication);
    $this->assertModelMissing($consent);
    $this->assertModelMissing($invitation);
});

test('an unrelated delete constraint is surfaced and does not log out the account', function () {
    $account = User::factory()->create();
    $interest = Interest::query()->create([
        'sender_id' => $account->id, 'receiver_id' => User::factory()->create()->id, 'status' => 'JEDA',
    ]);

    $this->actingAs($account)->withHeader('X-Account-Context', (string) $account->id)->withoutExceptionHandling();
    expect(fn () => $this->delete(route('profile.destroy'), ['password' => 'password']))
        ->toThrow(QueryException::class, 'FOREIGN KEY constraint failed');

    $this->assertAuthenticatedAs($account);
    $this->assertModelExists($account);
    $this->assertModelExists($interest);
});
