<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Mail\Transport\ArrayTransport;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\Transport\TransportInterface;
use Symfony\Component\Mime\RawMessage;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-01 10:00:00', 'UTC'));
    $this->participant = User::factory()->create(['is_verified' => false, 'date_of_birth' => null, 'age' => null]);
    $this->input = ['recipient_email' => 'invitee@example.test', 'method' => 'code'];
});

test('a confirmed participant can issue before KYC and stores only purpose keyed values', function () {
    $response = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), [
            ...$this->input,
            'recipient_email' => '  Invitee@Example.TEST  ',
            'participant_id' => User::factory()->create()->getKey(),
            'expires_at' => now()->addYear()->toIso8601String(),
        ])
        ->assertCreated()
        ->assertJsonPath('status', 'outstanding')
        ->assertJsonPath('invitation.created_at', '2026-12-01T10:00:00+00:00')
        ->assertJsonPath('invitation.expires_at', '2026-12-08T10:00:00+00:00')
        ->assertJsonPath('delivery', 'not_requested')
        ->assertDontSee('Invitee@Example.TEST')
        ->assertDontSee($this->input['recipient_email']);

    $code = $response->json('code');
    $invitation = $this->participant->pendampingInvitation()->sole();
    $key = app(Encrypter::class)->getKey();
    $derive = fn (string $purpose): string => hash_hkdf('sha256', $key, 32, "zawjan/pendamping/invitation/$purpose/v1");
    expect($code)->toMatch('/\A[0-9a-f]{32}\z/')
        ->and($invitation->credential_digest)->toBe(hash_hmac('sha256', $code, $derive('credential')))
        ->and($invitation->recipient_email_fingerprint)->toBe(hash_hmac('sha256', $this->input['recipient_email'], $derive('recipient')))
        ->and($response->json('invitation.version'))->not->toBe($invitation->credential_digest)
        ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($response->headers->hasCacheControlDirective('private'))->toBeTrue();

    $this->getJson(route('pendamping.invitation.show'))
        ->assertOk()
        ->assertExactJson(['status' => 'outstanding', 'invitation' => $response->json('invitation')])
        ->assertDontSee($code)
        ->assertDontSee($this->input['recipient_email']);
    $this->get(route('dashboard'))->assertOk()->assertDontSee($code)->assertDontSee($this->input['recipient_email']);
    $response->assertSessionMissing('_old_input');
});

test('a private CV draft and an invitation coexist without granting guardian or case data', function () {
    $wali = User::factory()->create([
        'role_id' => Role::query()->where('name', 'guardian')->sole()->id,
        'email' => $this->input['recipient_email'],
    ]);
    $answer = 'Private introduction: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.';
    $this->actingAs($this->participant)->putJson(route('cv.update'), [
        'answers' => ['about' => $answer, 'hobbies' => 'Reading books and cycling'], 'lock_version' => 0,
    ])->assertNoContent();

    $issued = $this->postJson(route('pendamping.invitation.store'), $this->input)
        ->assertCreated()->assertJsonPath('status', 'outstanding')
        ->assertDontSee($answer)->assertSessionMissing('_old_input');
    $code = $issued->json('code');
    $status = $this->getJson(route('pendamping.invitation.show'))->assertOk()
        ->assertExactJson(['status' => 'outstanding', 'invitation' => $issued->json('invitation')])
        ->assertDontSee($code)->assertDontSee($wali->email)->assertDontSee($answer);

    $this->getJson(route('cv.edit'))->assertOk()
        ->assertJsonPath('draft.answers', ['about' => $answer, 'hobbies' => 'Reading books and cycling'])->assertDontSee($code);
    $this->putJson(route('cv.update'), [
        'answers' => ['hobbies' => null], 'lock_version' => 1,
    ])->assertUnprocessable()->assertJsonValidationErrors('answers.hobbies');
    $this->putJson(route('cv.update'), [
        'answers' => ['about' => $answer, 'hobbies' => ''], 'lock_version' => 1,
    ])->assertNoContent();
    $this->getJson(route('cv.edit'))->assertOk()->assertJsonPath('draft.lock_version', 2)
        ->assertJsonPath('draft.answers', ['about' => $answer]);

    $guardian = User::factory()->guardian()->create();
    DB::table('guardians')->insert(['user_id' => $guardian->id, 'ward_user_id' => $this->participant->id]);
    $caseId = DB::table('interests')->insertGetId([
        'sender_id' => User::factory()->create()->id, 'receiver_id' => $this->participant->id, 'status' => 'JEDA',
    ]);
    DB::table('chat_rooms')->insert([
        'interest_id' => $caseId, 'status' => 'locked',
    ]);
    $noCases = fn (Assert $page) => $page->component('guardian/portal')->where('interests', []);
    $this->actingAs($wali)->getJson(route('cv.edit'))->assertForbidden()->assertDontSee($answer);
    $this->get(route('guardian.portal'))->assertOk()->assertInertia($noCases);
    $this->putJson(route('cv.update'), [
        'answers' => ['about' => 'Attempted edit: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'], 'lock_version' => 2,
    ])->assertForbidden();
    $this->post(route('pendamping.invitation.accept'), ['code' => $code.'!'])
        ->assertUnprocessable()->assertJsonValidationErrors('code')
        ->assertDontSee($code)->assertSessionMissing('_old_input');
    $this->assertDatabaseEmpty('pendamping_associations');

    $accepted = $this->postJson(route('pendamping.invitation.accept'), ['code' => $code])
        ->assertCreated()->assertJsonPath('status', 'pending_eligibility')
        ->assertDontSee($code)->assertDontSee($answer)->assertSessionMissing('_old_input');
    foreach ([$issued, $status, $accepted] as $response) {
        expect($response->headers->hasCacheControlDirective('private'))->toBeTrue()
            ->and($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    }
    $this->assertDatabaseHas('pendamping_associations', [
        'id' => $accepted->json('assignment_id'), 'participant_id' => $this->participant->id,
        'pendamping_id' => $wali->id,
    ]);
    $this->assertDatabaseEmpty('pendamping_invitations');
    $this->assertDatabaseMissing('guardians', ['user_id' => $wali->id]);
    $this->assertDatabaseHas('interests', ['id' => $caseId, 'status' => 'JEDA', 'receiver_guardian_approved_at' => null]);
    $this->assertDatabaseHas('guardians', ['user_id' => $guardian->id, 'ward_user_id' => $this->participant->id]);
    $this->assertDatabaseHas('chat_rooms', ['interest_id' => $caseId, 'status' => 'locked']);
    $this->get(route('guardian.portal'))->assertOk()->assertInertia($noCases);
    $this->getJson(route('cv.edit'))->assertForbidden()->assertDontSee($answer);
});

test('guests cannot manage an invitation', function () {
    $this->postJson(route('pendamping.invitation.store'), $this->input)->assertUnauthorized();
    $this->getJson(route('pendamping.invitation.show'))->assertUnauthorized();
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('unconfirmed or restricted accounts and non-participant roles are denied', function (string $condition) {
    match ($condition) {
        'unconfirmed' => $this->participant->forceFill(['email_verified_at' => null])->save(),
        'wrong role' => $this->participant->update(['role_id' => Role::query()->where('name', 'guardian')->sole()->getKey()]),
    };

    $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertForbidden();
    $this->getJson(route('pendamping.invitation.show'))->assertForbidden();
    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => str_repeat('a', 64)])->assertForbidden();
    $this->postJson(route('pendamping.invitation.retry'), ['version' => str_repeat('a', 64), ...$this->input])->assertForbidden();
    $this->assertDatabaseCount('pendamping_invitations', 0);
})->with(['unconfirmed', 'wrong role']);

test('known age uses the Jakarta birthday boundary and denies numeric underage legacy accounts', function () {
    $this->participant->update(['date_of_birth' => '2007-12-02']);
    $this->travelTo(CarbonImmutable::parse('2026-12-01 16:59:59', 'UTC'));
    $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertForbidden();

    $this->travel(1)->second();
    $this->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();

    $legacy = User::factory()->create(['date_of_birth' => null, 'age' => '18']);
    $this->actingAs($legacy)->postJson(route('pendamping.invitation.store'), $this->input)->assertForbidden();
});

test('invalid invitation form submissions never redirect or flash recipient input', function () {
    $this->actingAs($this->participant)
        ->post(route('pendamping.invitation.store'), ['recipient_email' => 'private-invalid-address', 'method' => 'bad'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['recipient_email', 'method'])
        ->assertDontSee('private-invalid-address')
        ->assertSessionMissing('_old_input');
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('an outstanding invitation blocks further issuance and expires at the seven-day boundary', function () {
    $first = $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
    $firstVersion = $first->json('invitation.version');
    $this->travelTo(CarbonImmutable::parse('2026-12-08 09:59:59', 'UTC'));
    $this->postJson(route('pendamping.invitation.store'), $this->input)->assertConflict();
    $this->getJson(route('pendamping.invitation.show'))->assertJsonPath('invitation.version', $firstVersion);

    $this->travel(1)->second();
    $this->getJson(route('pendamping.invitation.show'))->assertJsonPath('status', 'expired');
    $this->postJson(route('pendamping.invitation.retry'), [...$this->input, 'version' => $firstVersion])->assertConflict();
    $second = $this->postJson(route('pendamping.invitation.store'), $this->input)
        ->assertCreated()
        ->assertJsonPath('invitation.created_at', '2026-12-08T10:00:00+00:00')
        ->assertJsonPath('invitation.expires_at', '2026-12-15T10:00:00+00:00');

    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $firstVersion])->assertConflict();
    $this->getJson(route('pendamping.invitation.show'))->assertJsonPath('invitation.version', $second->json('invitation.version'));
    $this->assertDatabaseCount('pendamping_invitations', 1);
});

test('a different participant cannot inspect, cancel or retry another invitation', function () {
    $invite = $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
    $version = $invite->json('invitation.version');
    $other = User::factory()->create();
    $this->actingAs($other)->getJson(route('pendamping.invitation.show'))
        ->assertExactJson(['status' => 'none', 'invitation' => null]);
    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $version])->assertConflict();
    $this->postJson(route('pendamping.invitation.retry'), [...$this->input, 'version' => $version])->assertConflict();

    $this->actingAs($this->participant)->deleteJson(route('pendamping.invitation.destroy'), ['version' => $version])
        ->assertOk()
        ->assertExactJson(['status' => 'none', 'invitation' => null]);
    $this->assertDatabaseCount('pendamping_invitations', 0);
});

test('stale invitation account context rejects access and preserves both accounts', function (string $method, string $action) {
    $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), $this->input)
        ->assertCreated();

    $activeAccount = User::factory()->create();
    $this->actingAs($activeAccount);
    $input = match ($action) {
        'store' => [...$this->input, 'method' => 'email'],
        'retry' => ['recipient_email' => $this->input['recipient_email']],
        default => [],
    };
    if ($action !== 'store') {
        $activeInvitation = $this->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
        if ($action !== 'show') {
            $input['version'] = $activeInvitation->json('invitation.version');
        }
    }

    $before = DB::table('pendamping_invitations')->orderBy('id')->get()->all();

    $this->json($method, route("pendamping.invitation.$action"), $input, [
        'X-Pendamping-Redemption-Account' => (string) $this->participant->id,
    ])
        ->assertConflict()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson([
            'code' => 'account_context_changed',
            'message' => 'The active account changed. Reopen the invitation in the intended session.',
        ]);

    expect(DB::table('pendamping_invitations')->orderBy('id')->get()->all())->toEqual($before)
        ->and(Mail::mailer()->getSymfonyTransport()->messages())->toBeEmpty();
})->with([
    'status' => ['GET', 'show'],
    'issuance' => ['POST', 'store'],
    'rotation' => ['POST', 'retry'],
    'cancellation' => ['DELETE', 'destroy'],
]);

test('simulated email receives the same code as the issuer and a fragment-only entry link', function () {
    $response = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), [...$this->input, 'recipient_email' => 'INVITEE@example.test', 'method' => 'email'])
        ->assertCreated()
        ->assertJsonPath('delivery', 'sent');

    $transport = Mail::mailer()->getSymfonyTransport();
    expect($transport)->toBeInstanceOf(ArrayTransport::class);
    $message = $transport->messages()->sole()->getOriginalMessage();
    expect($message->getTo()[0]->getAddress())->toBe($this->input['recipient_email'])
        ->and($message->getTextBody())->toContain($response->json('code'))
        ->and($message->getTextBody())->toContain(rtrim(config('app.url'), '/').route('pendamping.invitation.entry', absolute: false).'#code='.$response->json('code'));
});

test('failed mail preserves the invitation and does not report the transport exception', function () {
    $level = DB::transactionLevel();
    $levelAtDelivery = null;
    $persistedAtDelivery = false;
    $transport = Mockery::mock(TransportInterface::class);
    $transport->shouldReceive('send')->once()->andReturnUsing(function (RawMessage $message) use (&$levelAtDelivery, &$persistedAtDelivery) {
        $levelAtDelivery = DB::transactionLevel();
        $persistedAtDelivery = $this->participant->pendampingInvitation()->exists();

        throw new TransportException($message->toString());
    });
    Mail::mailer()->setSymfonyTransport($transport);
    Log::spy();

    $response = $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), [...$this->input, 'method' => 'email'])
        ->assertCreated()
        ->assertJsonPath('delivery', 'failed')
        ->assertDontSee($this->input['recipient_email'])
        ->assertSessionMissing('_old_input');

    expect($response->json('code'))->toMatch('/\A[0-9a-f]{32}\z/')
        ->and($levelAtDelivery)->toBe($level)
        ->and($persistedAtDelivery)->toBeTrue();
    $this->assertDatabaseCount('pendamping_invitations', 1);
    Log::shouldNotHaveReceived('error');
    Log::shouldNotHaveReceived('warning');
});

test('a log mailer returns delivery failure without logging the message', function () {
    config(['mail.default' => 'log']);
    Log::spy();

    $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), [...$this->input, 'method' => 'email'])
        ->assertCreated()
        ->assertJsonPath('delivery', 'failed');

    $this->assertDatabaseCount('pendamping_invitations', 1);
    Log::shouldNotHaveReceived('debug');
});

test('delivery retry matches the email, rotates the code and preserves expiry and association', function () {
    $pendamping = User::factory()->create(['role_id' => Role::query()->where('name', 'guardian')->sole()->getKey()]);
    $assignment = $this->participant->pendampingAssociation()->create(['pendamping_id' => $pendamping->getKey(), 'accepted_at' => now()])->refresh();
    $first = $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
    $start = $first->json('invitation');
    $before = $this->participant->pendampingInvitation()->sole()->getAttributes();
    $this->travel(1)->hour();
    $this->post(route('pendamping.invitation.retry'), ['recipient_email' => 'mismatch@example.test', 'version' => $start['version']])
        ->assertUnprocessable()
        ->assertDontSee('mismatch@example.test')
        ->assertSessionMissing('_old_input');
    expect($this->participant->pendampingInvitation()->sole()->getAttributes())->toBe($before);

    $retry = $this->postJson(route('pendamping.invitation.retry'), ['recipient_email' => ' Invitee@EXAMPLE.TEST ', 'version' => $start['version']])
        ->assertOk()
        ->assertJsonPath('delivery', 'sent')
        ->assertJsonPath('invitation.created_at', $start['created_at'])
        ->assertJsonPath('invitation.expires_at', $start['expires_at']);
    $version = $retry->json('invitation.version');
    $after = $this->participant->pendampingInvitation()->sole()->getAttributes();
    expect($version)->not->toBe($start['version'])
        ->and($retry->json('code'))->not->toBe($first->json('code'))
        ->and($after['credential_digest'])->not->toBe($before['credential_digest'])
        ->and($after['recipient_email_fingerprint'])->toBe($before['recipient_email_fingerprint']);
    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $start['version']])->assertConflict();
    $this->postJson(route('pendamping.invitation.retry'), [...$this->input, 'version' => $start['version']])->assertConflict();
    expect($this->participant->pendampingInvitation()->sole()->getAttributes())->toBe($after);

    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $version])->assertOk();
    expect($this->participant->pendampingAssociation()->sole()->getAttributes())->toBe($assignment->getAttributes());
});

test('issuance and delivery retry share a per-participant rate limit while cancellation stays available', function () {
    $result = $this->actingAs($this->participant)
        ->postJson(route('pendamping.invitation.store'), $this->input)
        ->assertCreated();
    $version = $result->json('invitation.version');
    for ($attempt = 0; $attempt < 4; $attempt++) {
        $this->postJson(route('pendamping.invitation.retry'), ['version' => $version, 'recipient_email' => 'wrong@example.test'])
            ->assertUnprocessable();
    }

    $this->postJson(route('pendamping.invitation.retry'), [...$this->input, 'version' => $version])->assertStatus(429);
    $this->postJson(route('pendamping.invitation.store'), $this->input)->assertStatus(429);
    $this->deleteJson(route('pendamping.invitation.destroy'), ['version' => $version])->assertOk();
    $this->actingAs(User::factory()->create())->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
});

test('the delivery budget remains shared across minute windows', function () {
    $invite = $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)->assertCreated();
    $retry = ['version' => $invite->json('invitation.version'), 'recipient_email' => 'wrong@example.test'];
    for ($attempt = 1; $attempt < 20; $attempt++) {
        if ($attempt % 5 === 0) {
            $this->travel(61)->seconds();
        }
        $this->postJson(route('pendamping.invitation.retry'), $retry)->assertUnprocessable();
    }

    $this->travel(61)->seconds();
    $this->postJson(route('pendamping.invitation.retry'), $retry)->assertStatus(429);
    $this->postJson(route('pendamping.invitation.store'), $this->input)->assertStatus(429);
    $this->getJson(route('pendamping.invitation.show'))->assertJsonPath('invitation.version', $retry['version']);
});

test('a blocked participant is logged out before issuing an invitation', function () {
    $this->participant->update(['is_blocked' => true]);
    $this->actingAs($this->participant)->postJson(route('pendamping.invitation.store'), $this->input)
        ->assertRedirect(route('login'));
    $this->assertGuest();
    $this->assertDatabaseEmpty('pendamping_invitations');
});
