<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;

test('guests cannot read or save a private CV draft', function () {
    $this->getJson(route('cv.edit'))->assertUnauthorized();
    $this->putJson(route('cv.update'), ['answers' => [], 'lock_version' => 0])->assertUnauthorized();
    $this->get(route('cv.edit'))->assertRedirect(route('login'));
    $this->assertDatabaseEmpty('cv_drafts');
});

test('unconfirmed participants cannot read or save a private CV draft', function () {
    $user = User::factory()->unverified()->create();

    $this->actingAs($user)->getJson(route('cv.edit'))->assertForbidden();
    $this->putJson(route('cv.update'), ['answers' => [], 'lock_version' => 0])->assertForbidden();
    $this->get(route('cv.edit'))->assertRedirect(route('verification.notice'));
    $this->assertDatabaseEmpty('cv_drafts');
});

test('a pendamping or known underage participant cannot author a CV', function (string $account) {
    $attributes = match ($account) {
        'pendamping' => ['role_id' => Role::query()->where('name', 'guardian')->sole()->id],
        'underage' => ['date_of_birth' => CarbonImmutable::today('Asia/Jakarta')->subYears(18)->toDateString()],
        'legacy underage' => ['date_of_birth' => null, 'age' => '17'],
    };

    $user = User::factory()->create($attributes);

    $this->actingAs($user)->getJson(route('cv.edit'))->assertForbidden();
    $this->putJson(route('cv.update'), ['answers' => [], 'lock_version' => 0])->assertForbidden();
    $this->get(route('cv.edit'))->assertForbidden();
    $this->assertDatabaseEmpty('cv_drafts');
})->with(['pendamping', 'underage', 'legacy underage']);

test('CV authoring unlocks at Jakarta midnight on the participant nineteenth birthday', function () {
    $user = User::factory()->create(['date_of_birth' => '2007-12-01', 'age' => '19']);
    $payload = ['answers' => [], 'lock_version' => 0];
    $this->actingAs($user);

    $this->travelTo(CarbonImmutable::parse('2026-11-30 16:59:59', 'UTC'));
    $this->getJson(route('cv.edit'))->assertForbidden();
    $this->putJson(route('cv.update'), $payload)->assertForbidden();
    $this->assertDatabaseEmpty('cv_drafts');

    $this->travelTo(CarbonImmutable::parse('2026-11-30 17:00:00', 'UTC'));
    $this->getJson(route('cv.edit'))->assertOk()->assertJsonPath('draft.lock_version', 0);
    $this->putJson(route('cv.update'), $payload)->assertNoContent();
    $this->assertDatabaseHas('cv_drafts', ['user_id' => $user->id, 'lock_version' => 1]);
});

test('an eligible participant can start and save an empty draft before KYC or profile completion', function () {
    $user = User::factory()->create([
        'age' => null,
        'date_of_birth' => null,
        'is_verified' => false,
        'location' => null,
        'name' => str_repeat('x', 41),
        'phone_number' => null,
    ]);

    $read = $this->actingAs($user)->getJson(route('cv.edit'))
        ->assertOk()
        ->assertJsonPath('profile.displayName', $user->name)
        ->assertJsonPath('profile.city', null)
        ->assertJsonPath('schema.sections.dasar.fields.displayName.source', 'profile')
        ->assertJsonPath('schema.sections.dasar.fields.maritalStatus.options.0', 'Belum pernah menikah')
        ->assertJsonPath('draft.lock_version', 0)
        ->assertJsonPath('draft.updated_at', null)
        ->assertJsonPath('draft.answers', []);

    expect($read->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($read->headers->hasCacheControlDirective('private'))->toBeTrue()
        ->and(json_decode($read->getContent())->draft->answers)->toBeInstanceOf(stdClass::class);
    $this->assertDatabaseEmpty('cv_drafts');

    $this->putJson(route('cv.update'), ['answers' => (object) [], 'lock_version' => 0])->assertNoContent();
    $this->getJson(route('cv.edit'))
        ->assertJsonPath('draft.answers', [])
        ->assertJsonPath('draft.lock_version', 1)
        ->assertJsonStructure(['draft' => ['updated_at']]);
    $this->assertDatabaseHas('cv_drafts', ['user_id' => $user->id, 'lock_version' => 1]);
});

test('the owner can replace partial answers and reload after starting a fresh session', function () {
    $user = User::factory()->create(['location' => str_repeat('y', 41)]);
    $this->actingAs($user)->putJson(route('cv.update'), [
        'lock_version' => 0,
        'answers' => ['about' => '  Perkenalan singkat: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.  ', 'education' => 'Sarjana'],
    ])->assertNoContent();

    $this->putJson(route('cv.update'), [
        'lock_version' => 1,
        'answers' => ['about' => '   ', 'hobbies' => '  Membaca buku dan bersepeda pagi  '],
    ])->assertNoContent();

    $this->app['session']->invalidate();
    Auth::forgetGuards();
    $this->getJson(route('cv.edit'))->assertUnauthorized();

    $this->actingAs($user->fresh())->getJson(route('cv.edit'))
        ->assertOk()
        ->assertJsonPath('profile.city', $user->location)
        ->assertJsonPath('draft.lock_version', 2)
        ->assertJsonPath('draft.answers', ['hobbies' => 'Membaca buku dan bersepeda pagi']);
});

test('drafts are scoped to the signed-in account and explicit owner IDs cannot redirect a save', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();

    $this->actingAs($first)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Only the first participant can see this: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ])->assertNoContent();

    $this->actingAs($second)->getJson(route('cv.edit', ['user_id' => $first->id]))
        ->assertOk()
        ->assertJsonPath('draft.answers', [])
        ->assertJsonPath('draft.lock_version', 0);

    $this->putJson(route('cv.update'), [
        'answers' => ['about' => 'Attempted owner override: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
        'user_id' => $first->id,
    ])->assertUnprocessable()->assertJsonValidationErrors('payload');

    $this->putJson(route('cv.update'), [
        'answers' => ['about' => 'Separate owner: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ])->assertNoContent();

    expect($first->cvDraft()->sole()->answers)->toBe(['about' => 'Only the first participant can see this: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'])
        ->and($second->cvDraft()->sole()->answers)->toBe(['about' => 'Separate owner: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.']);
});

test('invalid draft inputs cannot change persisted answers or their version', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Saved draft: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ])->assertNoContent();
    $original = $user->cvDraft()->sole();

    $invalid = [
        ['answers', ['unknown' => 'Not a CV field']],
        ['answers', ['displayName' => 'Attempted rename']],
        ['answers', ['city' => 'Attempted location change']],
        ['answers', ['date_of_birth' => '1994-01-01']],
        ['answers', ['not a field key']],
        ['answers', 'not an answer map'],
        ['answers', null],
        ['answers.about', ['about' => 12]],
        ['answers.about', ['about' => ['not a string']]],
        ['answers.about', ['about' => null]],
        ['answers.about', ['about' => str_repeat('é', 601)]],
        ['answers.maritalStatus', ['maritalStatus' => 'Sudah menikah']],
        ['answers.education', ['education' => 'Custom value']],
        ['answers.timeline', ['timeline' => false]],
    ];

    foreach ($invalid as [$field, $answers]) {
        $this->putJson(route('cv.update'), ['answers' => $answers, 'lock_version' => 1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);
    }

    foreach ([-1, '1', true, null, 1.5, 4_294_967_296] as $version) {
        $this->putJson(route('cv.update'), ['answers' => [], 'lock_version' => $version])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('lock_version');
    }

    $this->putJson(route('cv.update', ['lock_version' => 1]), ['answers' => []])
        ->assertUnprocessable()->assertJsonValidationErrors('lock_version');
    $this->putJson(route('cv.update'), ['lock_version' => 1])
        ->assertUnprocessable()->assertJsonValidationErrors('answers');

    expect($original->refresh()->answers)->toBe(['about' => 'Saved draft: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'])
        ->and($original->lock_version)->toBe(1);
});

test('identical retries are no-ops and stale edits cannot overwrite a newer draft', function () {
    $user = User::factory()->create();
    $first = ['about' => 'First: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.', 'education' => 'Sarjana'];
    $latest = ['about' => 'Latest: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.', 'education' => 'Lainnya'];
    $this->actingAs($user)->putJson(route('cv.update'), ['answers' => $first, 'lock_version' => 0])->assertNoContent();
    $initialTime = $user->cvDraft()->sole()->updated_at->toISOString();

    $this->travel(1)->minutes();
    $this->putJson(route('cv.update'), [
        'answers' => ['education' => ' Sarjana ', 'about' => 'First: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.', 'hobbies' => ''],
        'lock_version' => 0,
    ])->assertNoContent();
    $this->getJson(route('cv.edit'))->assertJsonPath('draft.lock_version', 1)
        ->assertJsonPath('draft.updated_at', $initialTime);

    $this->putJson(route('cv.update'), ['answers' => $latest, 'lock_version' => 1])->assertNoContent();
    $this->putJson(route('cv.update'), ['answers' => $latest, 'lock_version' => 1])->assertNoContent();

    foreach ([0, 1] as $staleVersion) {
        $this->putJson(route('cv.update'), ['answers' => $first, 'lock_version' => $staleVersion])
            ->assertConflict()->assertJsonValidationErrors('draft_conflict')
            ->assertJsonMissingPath('draft');
    }

    $this->getJson(route('cv.edit'))->assertJsonPath('draft.answers', $latest)->assertJsonPath('draft.lock_version', 2);
    $this->assertDatabaseCount('cv_drafts', 1);
});

test('a positive version cannot create a missing draft', function () {
    $this->actingAs(User::factory()->create())->putJson(route('cv.update'), [
        'answers' => [],
        'lock_version' => 1,
    ])->assertConflict()->assertJsonValidationErrors('draft_conflict');
    $this->assertDatabaseEmpty('cv_drafts');
});

test('web validation and conflict redirects flash errors only', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Persisted answer: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ])->assertNoContent();

    $headers = ['X-Inertia' => 'true'];
    $this->put(route('cv.update'), [
        'answers' => ['about' => 'Private unsaved answer: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.', 'education' => 'Invalid'],
        'lock_version' => 1,
    ], $headers)->assertStatus(303)->assertRedirect(route('cv.edit'))
        ->assertSessionHasErrors('answers.education')->assertSessionMissing('_old_input');

    $this->put(route('cv.update'), [
        'answers' => ['about' => 'Private stale answer: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ], $headers)->assertStatus(303)->assertRedirect(route('cv.edit'))
        ->assertSessionHasErrors('draft_conflict')->assertSessionMissing('_old_input');

    $this->put(route('cv.update'), [
        'answers' => ['about' => 'Private valid answer: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 1,
    ], $headers)->assertStatus(303)->assertRedirect(route('cv.edit'))
        ->assertSessionHasNoErrors()->assertSessionMissing('_old_input');
});

test('the owner editor uses encrypted history and keeps private data in the JSON response', function () {
    $user = User::factory()->create(['location' => 'Private CV domicile', 'is_verified' => false]);
    $answer = 'Private CV answer must stay on the owner endpoint: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.';
    $this->actingAs($user)->putJson(route('cv.update'), [
        'answers' => ['about' => $answer],
        'lock_version' => 0,
    ])->assertNoContent();

    $this->withoutVite()->get(route('dashboard'))->assertOk()->assertDontSee($answer)->assertDontSee($user->location)
        ->assertInertia(fn (Assert $page) => $page
            ->where('canEditCv', true)
            ->missing('draft')->missing('schema')->missing('profile')
            ->missing('auth.user.cv_draft')->missing('auth.user.answers'));

    $this->get(route('cv.edit'))->assertOk()->assertDontSee('fonts.googleapis.com')
        ->assertViewHas('page.encryptHistory', true)
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertInertia(fn (Assert $page) => $page
            ->component('cv/editor')->missing('draft')->missing('profile'));

    $editor = $this->get(route('cv.edit'), [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => Inertia::getVersion(),
    ])->assertOk()->assertJsonPath('component', 'cv/editor')->assertJsonPath('encryptHistory', true)
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertJsonMissingPath('props.draft')->assertJsonMissingPath('props.profile')->assertJsonMissingPath('props.schema')
        ->assertDontSee($answer)->assertDontSee($user->location);

    expect($editor->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($editor->headers->hasCacheControlDirective('private'))->toBeTrue();

    $this->getJson(route('cv.edit'))->assertOk()->assertJsonPath('draft.answers.about', $answer)
        ->assertJsonPath('profile.city', $user->location);

    $this->post(route('logout'))->assertRedirect();
    $this->get(route('cv.edit'))->assertRedirect(route('login'))->assertDontSee($answer);
    $this->getJson(route('cv.edit'))->assertUnauthorized();
});

test('an open editor cannot read or write with a different account session', function () {
    $previous = User::factory()->create();
    $current = User::factory()->create();
    $current->cvDraft()->create(['answers' => ['about' => 'Current owner only: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'], 'lock_version' => 1]);
    $staleEditor = ['X-CV-Editor-Owner' => (string) $previous->id];
    $payload = ['answers' => ['about' => 'Input from the prior session: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'], 'lock_version' => 1];

    $this->actingAs($current)->json('HEAD', route('cv.edit'), [], $staleEditor)->assertForbidden();
    $this->json('HEAD', route('cv.edit'), [], ['X-CV-Editor-Owner' => (string) $current->id])
        ->assertNoContent()
        ->assertHeader('Cache-Control', 'no-store, private');

    $this->getJson(route('cv.edit'), $staleEditor)->assertForbidden()
        ->assertDontSee('Current owner only: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.');
    $this->putJson(route('cv.update'), $payload, $staleEditor)->assertForbidden();
    $this->assertDatabaseMissing('cv_drafts', ['user_id' => $previous->id]);
    $this->getJson(route('cv.edit'), ['X-CV-Editor-Owner' => (string) $current->id])
        ->assertOk()->assertJsonPath('draft.answers.about', 'Current owner only: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.')
        ->assertJsonPath('draft.lock_version', 1);
});

test('the dashboard omits the private editor entry for a confirmed ineligible account', function () {
    $user = User::factory()->create(['role_id' => Role::query()->where('name', 'guardian')->sole()->id]);

    $this->withoutVite()->actingAs($user)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('canEditCv', false));
});

test('a storage error returns a generic message without logging private query bindings', function () {
    Log::spy();
    $user = User::factory()->create();
    DB::unprepared("CREATE TRIGGER reject_cv_insert BEFORE INSERT ON cv_drafts BEGIN SELECT RAISE(ABORT, 'Simulated storage failure'); END;");

    $this->actingAs($user)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Private value: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
        'lock_version' => 0,
    ])->assertServiceUnavailable()->assertDontSee('Private value: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.');

    Log::shouldHaveReceived('error')->once()->with('Private CV draft storage failed.');
});

test('the database enforces unique draft ownership', function () {
    $user = User::factory()->create();
    $user->cvDraft()->create(['answers' => [], 'lock_version' => 1]);

    expect(fn () => $user->cvDraft()->create(['answers' => [], 'lock_version' => 1]))
        ->toThrow(UniqueConstraintViolationException::class);

    $this->assertDatabaseCount('cv_drafts', 1);
});

test('account deletion cascades only the deleted account draft', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $first->cvDraft()->create(['answers' => [], 'lock_version' => 1]);
    $second->cvDraft()->create(['answers' => [], 'lock_version' => 1]);

    $this->actingAs($first)->delete(route('profile.destroy'), ['password' => 'password'], ['X-Account-Context' => (string) $first->id])->assertRedirect('/');

    $this->assertDatabaseMissing('cv_drafts', ['user_id' => $first->id]);
    $this->assertDatabaseHas('cv_drafts', ['user_id' => $second->id]);
});

test('the CV migration rolls back independently and can run again on SQLite', function () {
    $user = User::factory()->create();
    $user->cvDraft()->create(['answers' => [], 'lock_version' => 1]);
    $migration = 'database/migrations/2026_12_01_000001_create_cv_drafts_table.php';
    $batch = DB::table('migrations')->where('migration', basename($migration, '.php'))->soleValue('batch');

    $this->artisan('migrate:rollback', ['--path' => $migration, '--batch' => $batch])->assertSuccessful();
    expect(Schema::hasTable('cv_drafts'))->toBeFalse();
    $this->assertDatabaseHas('users', ['id' => $user->id]);

    $this->artisan('migrate', ['--path' => $migration])->assertSuccessful();
    expect(Schema::hasTable('cv_drafts'))->toBeTrue();
    $this->assertDatabaseEmpty('cv_drafts');
});

test('blocked accounts are logged out before saving private drafts', function () {
    $this->actingAs(User::factory()->create(['is_blocked' => true]))
        ->putJson(route('cv.update'), ['answers' => [], 'lock_version' => 0])->assertRedirect(route('login'));
    $this->assertGuest();
    $this->assertDatabaseEmpty('cv_drafts');
});
