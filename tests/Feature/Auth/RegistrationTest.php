<?php

use App\Models\PolicyConsent;
use App\Models\Role;
use App\Models\User;
use App\Support\RegistrationPolicies;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Contracts\Notifications\Dispatcher;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Symfony\Component\Mailer\Exception\TransportException;

function registrationPayload(array $overrides = []): array
{
    return array_replace_recursive([
        'name' => 'Test User',
        'email' => 'test@example.test',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'candidate',
        'date_of_birth' => '2007-11-30',
        'policies' => [
            'terms_of_service' => ['accepted' => true, 'version' => 'draft-terms-test'],
            'privacy_policy' => ['accepted' => true, 'version' => 'draft-privacy-test'],
            'taaruf_acknowledgement' => ['accepted' => true, 'version' => 'draft-taaruf-test'],
        ],
    ], $overrides);
}

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
    $this->travelTo(CarbonImmutable::parse('2026-11-30 12:00:00', 'UTC'));
    config(['registration.policies' => [
        'terms_of_service' => ['version' => 'draft-terms-test', 'status' => 'draft', 'url' => 'https://example.test/terms'],
        'privacy_policy' => ['version' => 'draft-privacy-test', 'status' => 'draft', 'url' => 'https://example.test/privacy'],
        'taaruf_acknowledgement' => ['version' => 'draft-taaruf-test', 'status' => 'draft', 'url' => 'https://example.test/taaruf'],
    ]]);
    Notification::fake();
});

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/register')
        ->where('policies.privacy_policy.version', 'draft-privacy-test')
        ->where('policies.privacy_policy.status', 'draft'));
});

test('welcome offers registration only with the feature and current policies', function () {
    $this->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('welcome')
        ->where('canRegister', true)
        ->has('documents', 3)
        ->where('documents.0.title', 'Ketentuan Layanan')
        ->where('documents.0.url', 'https://example.test/terms')
        ->where('documents.0.status', 'draft'));

    $features = config('fortify.features');
    config(['fortify.features' => array_values(array_diff($features, [Features::registration()]))]);
    $this->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page->where('canRegister', false));

    config(['fortify.features' => $features, 'registration.policies.privacy_policy' => null]);
    $this->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('canRegister', false)
        ->where('documents', []));
});

test('new users can register', function () {
    $moderator = Role::query()->firstOrCreate(['name' => 'moderator'], ['is_moderator' => true]);
    $payload = registrationPayload([
        'email' => 'TEST@EXAMPLE.TEST',
        'role_id' => $moderator->getKey(),
        'is_verified' => true,
        'is_blocked' => true,
        'email_verified_at' => '2020-01-01 00:00:00',
        'age' => 99,
        'accepted_at' => '2020-01-01 00:00:00',
        'phone_number' => '00012345',
        'location' => 'Client supplied',
    ]);
    $response = $this->post(route('register.store'), $payload);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));

    $user = User::query()->sole();
    expect($user->role->name)->toBe('candidate')
        ->and($user->email)->toBe('test@example.test')
        ->and($user->date_of_birth->toDateString())->toBe('2007-11-30')
        ->and($user->age)->toBe('19')
        ->and($user->getRawOriginal('age'))->toBeNull()
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->is_verified)->toBeFalse()
        ->and($user->is_blocked)->toBeFalse()
        ->and($user->phone_number)->toBeNull()
        ->and($user->location)->toBeNull()
        ->and($user->policyConsents()->count())->toBe(3);
    foreach ($payload['policies'] as $identifier => $acknowledgement) {
        $this->assertDatabaseHas('policy_consents', [
            'user_id' => $user->getKey(),
            'policy_identifier' => $identifier,
            'policy_version' => $acknowledgement['version'],
            'accepted_at' => '2026-11-30 12:00:00',
        ]);
    }
    Notification::assertSentToTimes($user, VerifyEmail::class, 1);
    $this->get(route('dashboard'))->assertRedirect(route('verification.notice'));
});

test('registration renders one usable verification email', function () {
    // Exercise the real Markdown renderer with the isolated array mailer.
    Notification::swap(new ChannelManager(app()));
    $payload = registrationPayload();

    $this->post(route('register.store'), $payload)->assertRedirect(route('dashboard', absolute: false));

    $user = User::query()->sole();
    $this->assertAuthenticatedAs($user);
    expect($user->hasVerifiedEmail())->toBeFalse();

    $message = Mail::mailer()->getSymfonyTransport()->messages()->sole()->getOriginalMessage();
    expect($message->getTo()[0]->getAddress())->toBe($payload['email']);
    $path = route('verification.verify', ['id' => $user->id, 'hash' => sha1($user->email)]);
    expect(preg_match('~'.preg_quote($path, '~').'\?[^\s<>]+~', $message->getTextBody(), $matches))->toBe(1);
    expect($message->getHtmlBody())->toContain(e($matches[0]));

    $this->get($matches[0])->assertRedirect();
    expect($user->fresh()->hasVerifiedEmail())->toBeTrue();
});

test('ordinary registration ignores an absent or blank invitation credential', function (array $fields) {
    $response = $this->post(route('register.store'), registrationPayload($fields));

    expect([$response->getStatusCode(), RateLimiter::attempts('pendamping-invited-registration:127.0.0.1')])
        ->toBe([302, 0]);
    $response->assertRedirect(route('dashboard', absolute: false));
    $user = User::query()->sole();
    $this->assertAuthenticatedAs($user);
    expect($user->role->name)->toBe('candidate');
})->with([
    'absent' => [[]],
    'empty string' => [['invitation_code' => '']],
    'null' => [['invitation_code' => null]],
]);

test('malformed invitation credentials cannot fall back to ordinary registration', function (mixed $credential) {
    $this->postJson(route('register.store'), registrationPayload(['invitation_code' => $credential]))
        ->assertUnprocessable()->assertJsonValidationErrors('invitation_code')->assertSessionMissing('_old_input');

    expect(RateLimiter::attempts('pendamping-invited-registration:127.0.0.1'))->toBe(1);
    $this->assertGuest();
    $this->assertDatabaseEmpty('users');
})->with([
    'malformed string' => ['not-a-code'],
    'zero string' => ['0'],
    'false' => [false],
    'zero integer' => [0],
    'empty array' => [[]],
    'nonempty array' => [['not-a-code']],
]);

test('the invitation throttle still applies to supplied credentials only', function () {
    $payload = registrationPayload(['invitation_code' => 'not-a-code']);
    for ($attempt = 0; $attempt < 8; $attempt++) {
        $this->postJson(route('register.store'), $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('invitation_code');
    }
    $this->postJson(route('register.store'), $payload)->assertTooManyRequests()->assertHeader('Retry-After');

    $this->post(route('register.store'), registrationPayload(['invitation_code' => null]))
        ->assertRedirect(route('dashboard', absolute: false));
    expect(RateLimiter::attempts('pendamping-invited-registration:127.0.0.1'))->toBe(8);
    $this->assertAuthenticated();
});

test('a pendamping can register on their eighteenth birthday', function () {
    $this->post(route('register.store'), registrationPayload([
        'role' => 'guardian', 'date_of_birth' => '2008-11-30',
    ]))->assertSessionHasNoErrors()->assertRedirect(route('dashboard', absolute: false));

    $user = User::query()->sole();
    $this->assertAuthenticatedAs($user);
    expect($user->role->name)->toBe('guardian')->and($user->age)->toBe('18');
});

test('invalid registration fields are rejected before an account is created', function (array $invalid, string $field) {
    $this->postJson(route('register.store'), registrationPayload($invalid))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    $this->assertGuest();
    $this->assertDatabaseEmpty('users');
    $this->assertDatabaseEmpty('policy_consents');
})->with([
    'too young participant' => [['date_of_birth' => '2007-12-01'], 'date_of_birth'],
    'too young pendamping' => [['role' => 'guardian', 'date_of_birth' => '2008-12-01'], 'date_of_birth'],
    'impossible date' => [['date_of_birth' => '2007-02-29'], 'date_of_birth'],
    'incorrect date format' => [['date_of_birth' => '30/11/2007'], 'date_of_birth'],
    'future date' => [['date_of_birth' => '2026-12-01'], 'date_of_birth'],
    'legacy participant role' => [['role' => 'user'], 'role'],
    'legacy pendamping role' => [['role' => 'wali'], 'role'],
    'moderator role' => [['role' => 'moderator'], 'role'],
    'admin role' => [['role' => 'admin'], 'role'],
    'staff role' => [['role' => 'staff'], 'role'],
    'numeric role' => [['role' => 1], 'role'],
    'long display name' => [['name' => str_repeat('a', 41)], 'name'],
    'invalid email' => [['email' => 'no-address'], 'email'],
    'array email' => [['email' => ['test@example.test']], 'email'],
    'unconfirmed password' => [['password_confirmation' => 'different'], 'password'],
    'refused notice' => [['policies' => ['privacy_policy' => ['accepted' => false]]], 'policies.privacy_policy.accepted'],
    'stale policy' => [['policies' => ['terms_of_service' => ['version' => 'draft-old']]], 'policies.terms_of_service.version'],
    'nonexact version' => [['policies' => ['terms_of_service' => ['version' => 'draft-terms-test ']]], 'policies.terms_of_service.version'],
]);

test('registration and display age reach the role minimum together at Jakarta midnight', function (string $role, string $birthDate, int $minimumAge) {
    $existing = User::factory()->create([
        'role_id' => Role::query()->where('name', $role)->sole()->getKey(),
        'date_of_birth' => $birthDate,
    ])->refresh();
    $payload = registrationPayload(['role' => $role, 'date_of_birth' => $birthDate]);

    $this->travelTo(CarbonImmutable::parse('2026-11-30 16:59:59', 'UTC'));
    expect($existing->age)->toBe((string) ($minimumAge - 1));
    $this->postJson(route('register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('date_of_birth');
    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => $payload['email']]);

    $this->travelTo(CarbonImmutable::parse('2026-11-30 17:00:00', 'UTC'));
    $this->postJson(route('register.store'), $payload)->assertCreated();

    $registered = User::query()->where('email', $payload['email'])->sole();
    expect($existing->age)->toBe((string) $minimumAge)
        ->and($registered->age)->toBe($existing->age)
        ->and($registered->date_of_birth->toDateString())->toBe($birthDate)
        ->and($registered->getRawOriginal('created_at'))->toBe('2026-11-30 17:00:00')
        ->and($registered->policyConsents()->where('accepted_at', '2026-11-30 17:00:00')->count())->toBe(3);
})->with([
    'participant turns 19' => ['candidate', '2007-12-01', 19],
    'pendamping turns 18' => ['guardian', '2008-12-01', 18],
]);

test('a February 29 birthday reaches the age boundary at Jakarta midnight on March 1 of a non-leap year', function () {
    $payload = registrationPayload(['date_of_birth' => '2008-02-29']);

    $this->travelTo(CarbonImmutable::parse('2027-02-28 16:59:59', 'UTC'));
    $this->postJson(route('register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('date_of_birth');

    $this->travelTo(CarbonImmutable::parse('2027-02-28 17:00:00', 'UTC'));
    $this->postJson(route('register.store'), $payload)->assertCreated();
    expect(User::query()->sole()->age)->toBe('19');
});

test('email uniqueness is enforced after Fortify normalizes the address', function () {
    User::factory()->create(['email' => 'test@example.test']);

    $this->postJson(route('register.store'), registrationPayload(['email' => 'TEST@EXAMPLE.TEST']))
        ->assertUnprocessable()->assertJsonValidationErrors('email');

    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseEmpty('policy_consents');
});

test('an omitted acknowledgement is rejected', function () {
    $payload = registrationPayload();
    unset($payload['policies']['privacy_policy']);

    $this->postJson(route('register.store'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('policies.privacy_policy');
    $this->assertDatabaseEmpty('users');
});

test('the account and previously inserted acknowledgements roll back together', function () {
    Event::listen('eloquent.creating: '.PolicyConsent::class, function (PolicyConsent $consent) {
        if ($consent->policy_identifier === 'privacy_policy') {
            expect(PolicyConsent::query()->count())->toBe(1);

            throw new RuntimeException('Synthetic acknowledgement write failure');
        }
    });
    $this->withoutExceptionHandling();

    expect(fn () => $this->post(route('register.store'), registrationPayload()))
        ->toThrow(RuntimeException::class, 'Synthetic acknowledgement write failure');

    $this->assertDatabaseEmpty('users');
    $this->assertDatabaseEmpty('policy_consents');
    $this->assertGuest();
    Notification::assertNothingSent();
});

test('team registration displays the three bundled documents and records their versions', function () {
    config(['registration.policies' => [], 'registration.use_placeholders' => true]);
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('canRegister', true));
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page->where('canRegister', true));
    $this->get(route('pendamping.invitation.entry'))->assertInertia(fn (Assert $page) => $page->where('canRegister', true));
    $this->get(route('register', ['invited' => 1]))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('invited', true)->where('policies.terms_of_service.status', 'placeholder'));

    $policies = $this->get(route('register'))->assertOk()->viewData('page')['props']['policies'];
    $payload = registrationPayload();
    expect(array_keys($policies))->toEqualCanonicalizing(array_keys($payload['policies']));
    foreach ($policies as $id => $policy) {
        expect($policy['status'])->toBe('placeholder');
        $this->get($policy['url'])->assertOk()->assertSeeText('Dokumen sementara')
            ->assertSeeText(RegistrationPolicies::DOCUMENTS[$id]);
        $payload['policies'][$id]['version'] = $policy['version'];
    }
    $this->get('/kebijakan/placeholder-0.1/unknown')->assertNotFound();
    $this->postJson(route('register.store'), registrationPayload())->assertUnprocessable()
        ->assertJsonValidationErrors('policies.privacy_policy.version');
    $this->postJson(route('register.store'), $payload)->assertCreated();
    $user = User::query()->sole();
    expect($user->policyConsents()->pluck('policy_version', 'policy_identifier')->all())
        ->toEqual(array_map(fn ($policy) => $policy['version'], $policies));
    Notification::assertSentToTimes($user, VerifyEmail::class, 1);
});

test('placeholders never fill gaps in a release registry and can be disabled', function () {
    config(['registration.use_placeholders' => true, 'registration.policies.privacy_policy' => null]);
    $this->get(route('register'))->assertServiceUnavailable();
    config(['registration.policies' => [], 'registration.use_placeholders' => false]);
    $this->get(route('register'))->assertServiceUnavailable();
    $this->get(route('registration.policy', ['document' => 'privacy_policy']))->assertNotFound();
    $this->postJson(route('register.store'), registrationPayload())->assertServiceUnavailable();
    $this->assertDatabaseEmpty('users');
});

test('registration is unavailable without all required documents', function () {
    config(['registration.policies.privacy_policy' => null]);
    $this->get(route('register'))->assertServiceUnavailable();
    $this->postJson(route('register.store'), registrationPayload())->assertServiceUnavailable();
    $this->assertDatabaseEmpty('users');
});

test('production rejects test-only draft policies', function () {
    app()->instance('env', 'production');
    try {
        $this->withSession(['_token' => 'synthetic-csrf-token']);
        $this->get(route('register'))->assertServiceUnavailable();
        $this->postJson(route('register.store'), registrationPayload(), ['X-CSRF-TOKEN' => 'synthetic-csrf-token'])
            ->assertServiceUnavailable();
        $this->assertDatabaseEmpty('users');
    } finally {
        app()->instance('env', 'testing');
    }
});

test('failed initial delivery leaves the account signed in and able to resend', function () {
    $this->mock(Dispatcher::class)->shouldReceive('send')->once()
        ->andThrow(new TransportException('Synthetic delivery failure'));

    $this->post(route('register.store'), registrationPayload())->assertRedirect(route('dashboard', absolute: false));
    $user = User::query()->sole();
    $this->assertAuthenticatedAs($user);
    expect($user->policyConsents()->count())->toBe(3);
    $this->get(route('verification.notice'))->assertOk();

    $this->app->instance(Dispatcher::class, Notification::fake());
    $this->from(route('verification.notice'))->post(route('verification.send'), [], ['X-Account-Context' => (string) $user->id])
        ->assertRedirect(route('verification.notice'))->assertSessionHas('status', 'verification-link-sent');
    Notification::assertSentToTimes($user, VerifyEmail::class, 1);
});

test('registration saves valid gender selection and rejects invalid values', function () {
    $this->post(route('register.store'), registrationPayload(['gender' => 'invalid']))
        ->assertSessionHasErrors('gender');
    $this->assertDatabaseEmpty('users');

    $this->post(route('register.store'), registrationPayload(['gender' => 'female']))
        ->assertRedirect(route('dashboard', absolute: false));

    $this->assertDatabaseHas('users', [
        'email' => 'test@example.test',
        'gender' => 'female',
    ]);
});

test('auto verify email flag verifies new users immediately and redirects to onboarding', function () {
    config()->set('team_testing.auto_verify_email', true);
    Notification::fake();

    $response = $this->post(route('register.store'), registrationPayload([
        'email' => 'autoverify@example.test',
    ]));

    $user = User::where('email', 'autoverify@example.test')->firstOrFail();

    $response->assertRedirect(route('onboarding', absolute: false));
    expect($user->hasVerifiedEmail())->toBeTrue();
    Notification::assertNotSentTo($user, VerifyEmail::class);
});
