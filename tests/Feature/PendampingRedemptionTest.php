<?php

use App\Models\Role;
use App\Models\User;
use App\Support\PendampingInvitationCredentials;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;

function seedPendampingRedemption(User $participant, string $email): string
{
    $credentials = app(PendampingInvitationCredentials::class);
    $code = $credentials->generate();
    $participant->pendampingInvitation()->create([
        'credential_digest' => $credentials->digest($code),
        'recipient_email_fingerprint' => $credentials->fingerprint($email),
        'created_at' => now(),
        'expires_at' => now()->addDays(7),
    ]);

    return $code;
}

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-01 12:00:00', 'UTC'));
    $this->participant = User::factory()->candidate()->create();
    $this->waliRole = Role::query()->where('name', 'guardian')->sole();
    $this->recipient = User::factory()->create(['role_id' => $this->waliRole->id]);
    $this->code = seedPendampingRedemption($this->participant, $this->recipient->email);
});

test('entry and sign-in leave the invitation open until an explicit authenticated acceptance', function () {
    $this->withoutVite();
    $this->get(route('pendamping.invitation.entry').'?code='.$this->code)
        ->assertRedirect(route('pendamping.invitation.entry'))
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertDontSee($this->code);
    $this->get(route('pendamping.invitation.entry'))
        ->assertOk()
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertDontSee('fonts.googleapis.com')
        ->assertDontSee($this->code)
        ->assertInertia(fn (Assert $page) => $page
            ->component('pendamping/redeem-invitation')
            ->where('recipientState', 'guest')
            ->where('recipientAccountContext', null)
            ->where('canRegister', false)
            ->missing('invitation')
            ->missing('code'))
        ->assertSessionMissing('url.intended');
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertUnauthorized();
    $this->get(route('pendamping.invitation.entry', ['continue' => 'sign-in']))
        ->assertRedirect(route('login').'#')
        ->assertSessionHas('url.intended', route('pendamping.invitation.entry'));
    $this->post(route('login.store'), ['email' => $this->recipient->email, 'password' => 'password'])
        ->assertRedirect(route('pendamping.invitation.entry'));
    $this->assertAuthenticatedAs($this->recipient);
    $this->get(route('pendamping.invitation.entry'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('recipientState', 'ready')
            ->where('recipientAccountContext', (string) $this->recipient->id)
            ->missing('code'));
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);

    $response = $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertCreated()
        ->assertDontSee($this->code)
        ->assertDontSee($this->recipient->email)
        ->assertSessionMissing('_old_input');
    $assignment = $this->participant->pendampingAssociation()->sole();
    $response->assertExactJson(['status' => 'pending_eligibility', 'assignment_id' => $assignment->id]);
    expect($assignment->pendamping_id)->toBe($this->recipient->id)
        ->and($assignment->accepted_at->toDateTimeString())->toBe('2026-12-01 12:00:00')
        ->and($this->recipient->is_verified)->toBeFalse()
        ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($response->headers->hasCacheControlDirective('private'))->toBeTrue();
    $this->assertDatabaseCount('pendamping_invitations', 0);
    $this->assertDatabaseCount('guardians', 0);
    $this->assertDatabaseCount('chat_rooms', 0);
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertUnprocessable();
    $this->assertDatabaseCount('pendamping_associations', 1);
});

test('a stale redemption account context cannot read assignments or accept a valid invitation for the current account', function () {
    $previous = User::factory()->create(['role_id' => $this->waliRole->id]);
    $this->participant->pendampingAssociation()->create([
        'pendamping_id' => $previous->id,
        'accepted_at' => now(),
    ]);
    $otherParticipant = User::factory()->create();
    $currentAssignment = $otherParticipant->pendampingAssociation()->create([
        'pendamping_id' => $this->recipient->id,
        'accepted_at' => now(),
    ]);
    $invitations = DB::table('pendamping_invitations')->orderBy('participant_id')->get()->all();
    $associations = DB::table('pendamping_associations')->orderBy('id')->get()->all();
    $header = 'X-Pendamping-Redemption-Account';
    $stale = [$header => (string) $previous->id];

    $this->actingAs($this->recipient)->getJson(route('pendamping.association.assignments'), $stale)
        ->assertConflict()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('code', 'account_context_changed')
        ->assertJsonMissingPath('assignments')
        ->assertJsonMissingPath('capacity');

    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code], $stale)
        ->assertConflict()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('code', 'account_context_changed')
        ->assertJsonMissingPath('assignment_id')
        ->assertDontSee($this->code);

    expect(DB::table('pendamping_invitations')->orderBy('participant_id')->get()->all())->toEqual($invitations)
        ->and(DB::table('pendamping_associations')->orderBy('id')->get()->all())->toEqual($associations);

    $current = [$header => (string) $this->recipient->id];
    $this->getJson(route('pendamping.association.assignments'), $current)
        ->assertOk()
        ->assertJsonPath('assignments.0.assignment_id', $currentAssignment->id);
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code], $current)
        ->assertCreated()
        ->assertJsonPath('status', 'pending_eligibility');
    expect($this->participant->pendampingAssociation()->sole()->pendamping_id)->toBe($this->recipient->id);
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('the current recipient email must be confirmed independently before acceptance', function () {
    $this->recipient->forceFill(['email_verified_at' => null])->save();
    $this->actingAs($this->recipient)->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertForbidden();
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $verification = URL::temporarySignedRoute('verification.verify', now()->addMinutes(60), [
        'id' => $this->recipient->id,
        'hash' => sha1($this->recipient->email),
    ]);

    $this->get($verification)->assertRedirect();
    expect($this->recipient->refresh()->hasVerifiedEmail())->toBeTrue();
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertCreated();
});

test('wrong account, role, known age and restrictions prevent acceptance', function (string $condition, int $status) {
    match ($condition) {
        'email' => $this->recipient->update(['email' => 'changed@example.test']),
        'role' => $this->recipient->update(['role_id' => $this->participant->role_id]),
        'age' => $this->recipient->update(['date_of_birth' => '2009-12-02']),
        'legacy age' => $this->recipient->update(['date_of_birth' => null, 'age' => '17']),
        'blocked' => $this->recipient->update(['is_blocked' => true]),
        'issuer suspended' => $this->participant->update(['suspended_until' => now()->addDay()]),
        'issuer blocked' => $this->participant->update(['is_blocked' => true]),
    };

    $response = $this->actingAs($this->recipient)
        ->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertStatus($status)
        ->assertDontSee($this->code)
        ->assertDontSee($this->participant->email);
    if ($condition === 'blocked') {
        $response->assertRedirect(route('login'));
        $this->assertGuest();
    }
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);
})->with([
    ['email', 422], ['role', 403], ['age', 403], ['legacy age', 403], ['blocked', 302], ['issuer blocked', 422], ['issuer suspended', 422],
]);

test('ambiguous legacy account emails fail closed', function () {
    User::factory()->create(['email' => strtoupper($this->recipient->email)]);

    $this->actingAs($this->recipient)
        ->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertUnprocessable();
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);
});

test('query credentials and invalid form input are not echoed or flashed', function () {
    $this->actingAs($this->recipient)
        ->post(route('pendamping.invitation.accept').'?code='.$this->code)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('code')
        ->assertDontSee($this->code)
        ->assertSessionMissing('_old_input');

    $this->post(route('pendamping.invitation.accept'), ['code' => 'private-invalid-value'])
        ->assertUnprocessable()
        ->assertDontSee('private-invalid-value')
        ->assertSessionMissing('_old_input');
    $this->assertDatabaseCount('pendamping_invitations', 1);
});

test('an invitation expires at its deadline', function () {
    $this->travel(7)->days();

    $this->actingAs($this->recipient)
        ->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertUnprocessable();
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);
});

test('a cancelled invitation cannot be redeemed', function () {
    $version = $this->actingAs($this->participant)
        ->getJson(route('pendamping.invitation.show'))->json('invitation.version');
    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $version])->assertOk();

    $this->actingAs($this->recipient)
        ->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertUnprocessable();
    $this->assertDatabaseCount('pendamping_invitations', 0);
    $this->assertDatabaseCount('pendamping_associations', 0);
});

test('rotation invalidates the old code and the replacement code can be redeemed', function () {
    $version = $this->actingAs($this->participant)
        ->getJson(route('pendamping.invitation.show'))->json('invitation.version');
    $newCode = $this->postJson(route('pendamping.invitation.retry'), [
        'version' => $version,
        'recipient_email' => $this->recipient->email,
    ])->assertOk()->json('code');

    $this->actingAs($this->recipient)->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertUnprocessable();
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $newCode])->assertCreated();
});

test('inactive assignments count toward configurable capacity and failed replacement preserves the original', function () {
    $oldPendamping = User::factory()->create(['role_id' => $this->waliRole->id]);
    $original = $this->participant->pendampingAssociation()->create([
        'pendamping_id' => $oldPendamping->id,
        'accepted_at' => now()->subDays(30),
    ])->refresh();
    foreach (User::factory()->count(3)->create() as $participant) {
        $participant->pendampingAssociation()->create(['pendamping_id' => $this->recipient->id, 'accepted_at' => now()->subDays(30)]);
    }

    expect($this->recipient->is_verified)->toBeFalse();
    $this->actingAs($this->recipient)->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertConflict();
    expect($this->participant->pendampingAssociation()->sole()->getAttributes())->toBe($original->getAttributes());
    $this->assertDatabaseCount('pendamping_invitations', 1);

    config(['pendamping.capacity' => 4]);
    $response = $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertCreated();
    $replacement = $this->participant->pendampingAssociation()->sole();
    expect($replacement->id)->not->toBe($original->id)
        ->and($replacement->pendamping_id)->toBe($this->recipient->id)
        ->and($this->recipient->pendampingAssignments()->count())->toBe(4);
    $response->assertJsonPath('assignment_id', $replacement->id);
    $this->assertModelMissing($original);
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('reaccepting with the current pendamping reuses the capacity slot but gets a new identity', function () {
    config(['pendamping.capacity' => 1]);
    $original = $this->participant->pendampingAssociation()->create([
        'pendamping_id' => $this->recipient->id,
        'accepted_at' => now()->subDay(),
    ]);

    $this->actingAs($this->recipient)->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertCreated();
    expect($this->recipient->pendampingAssignments()->sole()->id)->not->toBe($original->id);
    $this->assertModelMissing($original);
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('an exception at invitation consumption rolls back a replacement', function () {
    $oldPendamping = User::factory()->create(['role_id' => $this->waliRole->id]);
    $original = $this->participant->pendampingAssociation()->create([
        'pendamping_id' => $oldPendamping->id,
        'accepted_at' => now(),
    ])->refresh();
    DB::unprepared("CREATE TRIGGER reject_test_consumption BEFORE DELETE ON pendamping_invitations BEGIN SELECT RAISE(ABORT, 'test failure'); END");

    $this->actingAs($this->recipient)
        ->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])
        ->assertServiceUnavailable()
        ->assertDontSee('test failure');
    expect($this->participant->pendampingAssociation()->sole()->getAttributes())->toBe($original->getAttributes());
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 1);
});

test('redemption is rate limited per account independently from invitation management', function () {
    $this->actingAs($this->recipient);
    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson(route('pendamping.invitation.accept'), ['code' => str_repeat('0', 32)])->assertUnprocessable();
    }

    $this->postJson(route('pendamping.invitation.accept'), ['code' => $this->code])->assertStatus(429);
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseCount('pendamping_associations', 0);
});

function pendampingRegistrationPayload(string $email, string $code): array
{
    config(['registration.policies' => [
        'terms_of_service' => ['version' => 'terms-v1', 'status' => 'approved', 'url' => 'https://example.test/terms'],
        'privacy_policy' => ['version' => 'privacy-v1', 'status' => 'approved', 'url' => 'https://example.test/privacy'],
        'taaruf_acknowledgement' => ['version' => 'taaruf-v1', 'status' => 'approved', 'url' => 'https://example.test/taaruf'],
    ]]);

    return [
        'name' => 'Invited Pendamping',
        'email' => strtoupper($email),
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'candidate',
        'date_of_birth' => '2008-12-01',
        'policies' => [
            'terms_of_service' => ['accepted' => true, 'version' => 'terms-v1'],
            'privacy_policy' => ['accepted' => true, 'version' => 'privacy-v1'],
            'taaruf_acknowledgement' => ['accepted' => true, 'version' => 'taaruf-v1'],
        ],
        'invitation_code' => $code,
    ];
}

test('invited registration returns Inertia validation errors without flashing the credential', function () {
    $payload = pendampingRegistrationPayload($this->recipient->email, $this->code);
    $this->get(route('register'))->assertOk();
    $this->withCookie(config('session.cookie'), session()->getId());
    $headers = [
        'Accept' => 'text/html, application/xhtml+xml',
        'X-Requested-With' => 'XMLHttpRequest',
        'X-Inertia' => 'true',
        'X-Inertia-Version' => Inertia::getVersion(),
    ];

    $this->from(route('register'))
        ->post(route('register.store'), [...$payload, 'email' => 'wrong@example.test'], $headers)
        ->assertRedirect(route('register'))
        ->assertSessionHasErrors('invitation_code')
        ->assertSessionHas('_old_input.email', 'wrong@example.test')
        ->assertSessionMissing('_old_input.invitation_code')
        ->assertDontSee($this->code);
    $this->get(route('register'), $headers)->assertOk()->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'auth/register')
        ->assertJsonPath('props.errors.invitation_code', 'Kode undangan tidak dapat digunakan untuk email ini. Periksa kembali undangan Anda.');
    $this->assertGuest();
    $this->assertDatabaseCount('users', 2);
    $this->assertDatabaseCount('pendamping_invitations', 1);
    $this->assertDatabaseEmpty('pendamping_associations');
});

test('invited registration reports basic field errors independently of the recipient email', function (array $omitted, array $overrides, array $errors) {
    $payload = [...pendampingRegistrationPayload($this->recipient->email, $this->code), ...$overrides];
    $payload = array_diff_key($payload, array_flip($omitted));

    $matching = $this->postJson(route('register.store'), $payload)->assertUnprocessable()
        ->assertJsonValidationErrors($errors)->assertJsonMissingValidationErrors(['email', 'invitation_code']);
    $mismatching = $this->postJson(route('register.store'), [...$payload, 'email' => 'wrong@example.test'])
        ->assertUnprocessable();

    expect($mismatching->json())->toBe($matching->json());
    $this->assertGuest();
    $this->assertDatabaseCount('users', 2);
    $this->assertDatabaseEmpty('policy_consents');
})->with([
    'missing registration details' => [['name', 'password', 'password_confirmation', 'role', 'date_of_birth', 'policies'], [], ['name', 'password', 'date_of_birth', 'policies']],
    'malformed birth date' => [[], ['date_of_birth' => '31/02/2008'], ['date_of_birth']],
    'below the wali minimum age' => [[], ['date_of_birth' => '2008-12-02'], ['date_of_birth']],
]);

test('invited registration uses the same rejection for wrong binding and an existing recipient account', function () {
    $payload = pendampingRegistrationPayload($this->recipient->email, $this->code);

    $existing = $this->postJson(route('register.store'), $payload)->assertUnprocessable();
    $wrong = $this->postJson(route('register.store'), [...$payload, 'email' => 'wrong@example.test'])
        ->assertUnprocessable();

    expect(array_keys($existing->json('errors')))->toBe(['invitation_code'])
        ->and($wrong->json())->toBe($existing->json());
    $this->assertGuest();
    $this->assertDatabaseCount('users', 2);
    $this->assertDatabaseEmpty('policy_consents');
    $this->assertDatabaseCount('pendamping_invitations', 1);
});

test('invited registration rejects expired and unknown invitation credentials for an unused email', function () {
    $owner = User::factory()->create();
    $email = 'expired-invite@example.test';
    $code = seedPendampingRedemption($owner, $email);
    $payload = pendampingRegistrationPayload($email, $code);

    $unknown = $this->postJson(route('register.store'), [...$payload, 'invitation_code' => str_repeat('0', 32)])
        ->assertUnprocessable()->assertJsonValidationErrors('invitation_code');
    $this->travel(8)->days();
    $this->postJson(route('register.store'), $payload)->assertUnprocessable()->assertExactJson($unknown->json());

    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => $email]);
    $this->assertDatabaseEmpty('policy_consents');
    expect($owner->pendampingInvitation()->exists())->toBeTrue();
});

test('an email uniqueness conflict at the invited account insert has the same validation response', function () {
    $email = 'concurrent-invite@example.test';
    $code = seedPendampingRedemption(User::factory()->create(), $email);
    $payload = pendampingRegistrationPayload($email, $code);

    $wrong = $this->postJson(route('register.store'), [...$payload, 'email' => 'wrong@example.test'])
        ->assertUnprocessable()->assertJsonValidationErrors('invitation_code');

    $recipientId = $this->recipient->id;
    User::creating(static function (User $user) use ($recipientId): void {
        DB::table('users')->where('id', $recipientId)->update(['email' => $user->email]);
    });

    $this->postJson(route('register.store'), $payload)->assertUnprocessable()->assertExactJson($wrong->json());
    $this->assertGuest();
    $this->assertDatabaseHas('users', ['id' => $recipientId, 'email' => $this->recipient->email]);
    $this->assertDatabaseMissing('users', ['email' => $email]);
    $this->assertDatabaseEmpty('policy_consents');
});

test('invited registration uses Fortify and forces the guardian role without consuming the invitation', function () {
    Notification::fake();
    $email = 'new-pendamping@example.test';
    $owner = User::factory()->create();
    $code = seedPendampingRedemption($owner, $email);
    $payload = pendampingRegistrationPayload($email, $code);

    $this->postJson(route('register.store'), [...$payload, 'email' => 'wrong@example.test'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('invitation_code')
        ->assertDontSee($code)
        ->assertDontSee('wrong@example.test')
        ->assertSessionMissing('_old_input');
    $this->postJson(route('register.store'), [...$payload, 'date_of_birth' => '2008-12-02'])
        ->assertUnprocessable()->assertJsonValidationErrors('date_of_birth');
    $this->postJson(route('register.store'), [...$payload, 'policies' => []])
        ->assertUnprocessable()->assertJsonValidationErrors('policies');
    $this->assertGuest();
    $this->assertDatabaseCount('policy_consents', 0);

    $this->postJson(route('register.store'), $payload)->assertCreated()->assertDontSee($code)->assertSessionMissing('_old_input');
    $registered = User::query()->where('email', $email)->sole();
    $this->assertAuthenticatedAs($registered);
    expect($registered->role_id)->toBe($this->waliRole->id)
        ->and($registered->age)->toBe('18')
        ->and($registered->hasVerifiedEmail())->toBeFalse()
        ->and($registered->policyConsents()->count())->toBe(3);
    Notification::assertSentToTimes($registered, VerifyEmail::class, 1);
    expect($owner->pendampingInvitation()->exists())->toBeTrue();
    $this->assertDatabaseCount('pendamping_associations', 0);
    $this->postJson(route('pendamping.invitation.accept'), ['code' => $code])->assertForbidden();
});

test('a valid invitation cannot bypass the public registration closure', function () {
    config(['registration.policies' => []]);
    $email = 'registration-closed@example.test';
    $code = seedPendampingRedemption(User::factory()->create(), $email);

    $this->get(route('register'))->assertServiceUnavailable();
    $this->get(route('register', ['invited' => 1]))->assertServiceUnavailable();
    $this->postJson(route('register.store'), ['email' => $email, 'invitation_code' => $code])
        ->assertServiceUnavailable()->assertDontSee($code)->assertDontSee($email);
    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => $email]);
    $this->assertDatabaseCount('pendamping_invitations', 2);
    $this->assertDatabaseCount('pendamping_associations', 0);
});

test('invited web registration returns through standard email confirmation to manual redemption', function () {
    $this->withoutVite();
    Notification::fake();
    $email = 'web-invited@example.test';
    $owner = User::factory()->create();
    $code = seedPendampingRedemption($owner, $email);
    $payload = pendampingRegistrationPayload($email, $code);

    $this->get(route('register', ['invited' => 1]))->assertOk()
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertDontSee('fonts.googleapis.com')
        ->assertInertia(fn (Assert $page) => $page->component('auth/register')->where('invited', true));

    $entry = route('pendamping.invitation.entry');
    $confirmation = route('pendamping.invitation.entry', ['continue' => 'confirm-email']);
    $this->post(route('register.store'), $payload)
        ->assertRedirect($confirmation)
        ->assertSessionMissing('_old_input.invitation_code');
    $account = User::query()->where('email', $email)->sole();
    $this->assertAuthenticatedAs($account);
    $this->get($confirmation)->assertRedirect(route('verification.notice').'#')->assertSessionHas('url.intended', $entry);
    $this->get(URL::temporarySignedRoute('verification.verify', now()->addMinutes(10), [
        'id' => $account->id,
        'hash' => sha1($account->email),
    ]))->assertRedirect($entry);
    $this->get($entry)->assertOk()->assertInertia(fn (Assert $page) => $page->where('recipientState', 'ready'));
    expect($account->refresh()->hasVerifiedEmail())->toBeTrue()
        ->and($owner->pendampingInvitation()->exists())->toBeTrue();
    $this->assertDatabaseEmpty('pendamping_associations');
});
