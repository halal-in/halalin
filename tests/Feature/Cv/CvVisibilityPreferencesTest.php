<?php

use App\Actions\Cv\CvPublicationLifecycle;
use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationAuthority;
use App\Models\CvPublication;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Config;
use Inertia\Testing\AssertableInertia as Assert;

function cvVisibilityMaximums(): array
{
    // Test ceilings are independent of production publication and disclosure policy.
    return array_replace(array_fill_keys([
        'displayName', 'city', 'maritalStatus', 'education', 'occupation', 'about',
        'hobbies', 'readiness', 'timeline', 'criteria', 'relocation', 'values', 'communication',
    ], 'owner_only'), [
        'about' => 'protected', 'education' => 'protected', 'hobbies' => 'catalog',
    ]);
}

function cvVisibilityLifecycle(): CvPublicationLifecycle
{
    return new CvPublicationLifecycle(new class implements CvPublicationAuthority
    {
        public function authorizePublication(User $owner): array
        {
            return cvVisibilityMaximums();
        }

        public function authorizeWithdrawal(User $owner): void {}
    });
}

function cvVisibilityPublish(User $owner): CvPublication
{
    $owner->cvDraft()->create([
        'lock_version' => 1,
        'answers' => [
            'maritalStatus' => 'Belum pernah menikah',
            'about' => 'Perkenalan privat untuk fixture: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
            'readiness' => 'Siap berdiskusi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.',
            'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
            'relocation' => 'Didiskusikan bersama',
            'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
            'hobbies' => 'Membaca buku dan bersepeda pagi',
        ],
    ]);

    return cvVisibilityLifecycle()->publish($owner, 1, null)->refresh();
}

function cvVisibilityWithCatalogPreference(User $owner, bool $hasOwnerRestriction = false): CvPublication
{
    $state = cvVisibilityPublish($owner);
    if ($hasOwnerRestriction) {
        $state->setVisibilityPreferences(['hobbies' => 'owner_only'], cvVisibilityMaximums());
    }
    $state->setVisibilityPreferences(['hobbies' => 'catalog'], cvVisibilityMaximums());
    $state->save();

    return $state->refresh();
}

beforeEach(function () {
    Config::set('taaruf_cv_visibility.maximum_visibility', cvVisibilityMaximums());
    $this->owner = User::factory()->candidate()->create(['name' => 'Nama Peserta', 'location' => 'Bandung']);
});

test('visibility endpoints require an authenticated email-confirmed participant', function () {
    $payload = ['state_token' => null, 'preferences' => ['hobbies' => 'protected']];
    $this->getJson(route('cv.visibility.edit'))->assertUnauthorized();
    $this->putJson(route('cv.visibility.update'), $payload)->assertUnauthorized();

    $unconfirmed = User::factory()->unverified()->create();
    $this->actingAs($unconfirmed)->getJson(route('cv.visibility.edit'))->assertForbidden();
    $this->putJson(route('cv.visibility.update'), $payload)->assertForbidden();

    $pendamping = User::factory()->create(['role_id' => Role::query()->where('name', 'guardian')->sole()->id]);
    $this->actingAs($pendamping)->getJson(route('cv.visibility.edit'))->assertForbidden();
    $this->putJson(route('cv.visibility.update'), $payload)->assertForbidden();
    $this->assertDatabaseEmpty('cv_publications');
});

test('owner responses are private and client-supplied owner identity cannot redirect access', function () {
    $this->actingAs($this->owner)->get(route('cv.visibility.edit'))->assertNotFound();
    $saved = $this->putJson(route('cv.visibility.update'), [
        'state_token' => null, 'preferences' => ['hobbies' => 'protected'],
    ])->assertOk();
    $token = $saved->json('state_token');
    expect($saved->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($saved->headers->hasCacheControlDirective('private'))->toBeTrue();

    $other = User::factory()->create();
    $this->actingAs($other)->getJson(route('cv.visibility.edit', ['owner_id' => $this->owner->id]))
        ->assertUnprocessable()->assertJsonValidationErrors('payload');
    $this->putJson(route('cv.visibility.update'), [
        'owner_id' => $this->owner->id, 'state_token' => null, 'preferences' => [],
    ])->assertUnprocessable()->assertJsonValidationErrors('payload');
    $this->putJson(route('cv.visibility.update', ['user_id' => $this->owner->id]), [
        'state_token' => null, 'preferences' => [],
    ])->assertUnprocessable()->assertJsonValidationErrors('payload');
    $read = $this->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('state_token', null)->assertJsonPath('preferences', []);
    expect($read->headers->hasCacheControlDirective('no-store'))->toBeTrue()
        ->and($read->headers->hasCacheControlDirective('private'))->toBeTrue();

    $conflict = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertConflict()->assertJsonValidationErrors('visibility_conflict')->assertJsonMissingPath('preferences');
    expect($conflict->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    expect(CvPublication::query()->sole()->desired_visibility)->toBe(['hobbies' => 'protected']);
});

test('missing or incomplete production limits make owner management unavailable', function () {
    foreach ([null, ['hobbies' => 'catalog']] as $limits) {
        Config::set('taaruf_cv_visibility.maximum_visibility', $limits);
        $response = $this->actingAs($this->owner)->getJson(route('cv.visibility.edit'))->assertServiceUnavailable();
        expect($response->headers->hasCacheControlDirective('no-store'))->toBeTrue();
        $this->putJson(route('cv.visibility.update'), [
            'state_token' => null, 'preferences' => ['hobbies' => 'owner_only'],
        ])->assertServiceUnavailable();
    }
    $this->assertDatabaseEmpty('cv_publications');
});

test('a stale browser settings dialog cannot read or write for a different session owner', function () {
    $other = User::factory()->create();
    $headers = ['X-CV-Editor-Owner' => (string) $this->owner->id];
    $payload = ['state_token' => null, 'preferences' => ['hobbies' => 'owner_only']];

    $this->actingAs($other)->getJson(route('cv.visibility.edit'), $headers)
        ->assertForbidden()->assertJsonMissingPath('fields');
    $this->putJson(route('cv.visibility.update'), $payload, $headers)->assertForbidden();
    $this->assertDatabaseEmpty('cv_publications');

    $this->putJson(route('cv.visibility.update'), $payload, ['X-CV-Editor-Owner' => (string) $other->id])
        ->assertOk()->assertJsonPath('preferences.hobbies', 'owner_only');
    $this->assertDatabaseHas('cv_publications', ['user_id' => $other->id]);
});

test('visibility entry keeps preferences outside page props and offers recovery for a restricted snapshot owner', function () {
    $state = cvVisibilityPublish($this->owner);
    $this->withoutVite()->actingAs($this->owner)->get(route('cv.edit'))
        ->assertOk()->assertDontSee('Perkenalan privat untuk fixture: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.')
        ->assertInertia(fn (Assert $page) => $page->component('cv/editor')->missing('preferences')->missing('fields')->missing('state_token'));

    $this->owner->forceFill(['date_of_birth' => User::ageCalendarDate()->subYears(18)->toDateString()])->save();
    $this->get(route('cv.edit'))->assertForbidden();
    $this->get(route('dashboard'))->assertOk()->assertDontSee($state->stateToken())
        ->assertInertia(fn (Assert $page) => $page->component('dashboard')
            ->where('canEditCv', false)->where('canRestrictCv', true)->missing('preferences')->missing('state_token'));

    $ineligible = User::factory()->create(['date_of_birth' => User::ageCalendarDate()->subYears(18)->toDateString()]);
    $this->actingAs($ineligible)->get(route('dashboard'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('canEditCv', false)->where('canRestrictCv', false));
});

test('an audience outage preserves existing publication restrictions and fails closed', function () {
    $state = cvVisibilityPublish($this->owner);
    $this->actingAs($this->owner)->putJson(route('cv.visibility.update'), [
        'state_token' => $state->stateToken(), 'preferences' => ['hobbies' => 'protected'],
    ])->assertOk()->assertJsonPath('fields.hobbies.effective_visibility', 'protected');

    $state->refresh();
    expect($state->desired_visibility)->toBe(['hobbies' => 'protected'])
        ->and($state->visibility_restrictions)->toBe(['hobbies' => 'protected']);
    $before = $state->getRawOriginal();
    Config::set('taaruf_cv_visibility.maximum_visibility', null);

    $this->getJson(route('cv.visibility.edit'))->assertServiceUnavailable()
        ->assertJsonMissingPath('fields')->assertDontSee('Perkenalan privat untuk fixture: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.');
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $state->stateToken(), 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertServiceUnavailable();

    expect($state->refresh()->getRawOriginal())->toBe($before)
        ->and($state->visibilityCeiling('hobbies', null))->toBe(CvAudience::OwnerOnly);
});

test('an owner can prepare optional preferences before a first publication', function () {
    $this->actingAs($this->owner)->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('status', 'unpublished')
        ->assertJsonPath('publication_version', 0)
        ->assertJsonPath('state_token', null)
        ->assertJsonPath('fields.about.label', 'Perkenalan singkat')
        ->assertJsonPath('fields.about.required', true)
        ->assertJsonPath('fields.about.options', ['protected'])
        ->assertJsonPath('fields.hobbies.options', ['catalog', 'protected', 'owner_only'])
        ->assertJsonPath('fields.hobbies.maximum_visibility', 'catalog')
        ->assertJsonPath('fields.hobbies.authorized_visibility', null)
        ->assertJsonPath('fields.hobbies.effective_visibility', null);
    $this->assertDatabaseEmpty('cv_publications');

    $saved = $this->putJson(route('cv.visibility.update'), [
        'state_token' => null, 'preferences' => ['hobbies' => 'protected'],
    ])->assertOk()
        ->assertJsonPath('status', 'unpublished')
        ->assertJsonPath('publication_version', 0)
        ->assertJsonPath('preferences.hobbies', 'protected')
        ->assertJsonPath('fields.hobbies.desired_visibility', 'protected')
        ->assertJsonPath('fields.hobbies.authorized_visibility', null)
        ->assertJsonPath('fields.hobbies.expansion_requires_republication', false);

    $state = CvPublication::query()->sole();
    expect($saved->json('state_token'))->toBe($state->stateToken())
        ->and($state->snapshot)->toBeNull()
        ->and($state->published_at)->toBeNull();
    $this->assertDatabaseEmpty('cv_drafts');
});

test('tightened policy presents consistent historical preferences without changing the snapshot', function (bool $hasOwnerRestriction) {
    $state = cvVisibilityWithCatalogPreference($this->owner, $hasOwnerRestriction);
    $before = $state->getRawOriginal();
    $token = $state->stateToken();
    Config::set('taaruf_cv_visibility.maximum_visibility', [...cvVisibilityMaximums(), 'hobbies' => 'protected']);

    $this->actingAs($this->owner)->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('preferences.hobbies', 'protected')
        ->assertJsonPath('fields.hobbies.desired_visibility', 'protected')
        ->assertJsonPath('fields.hobbies.maximum_visibility', 'protected')
        ->assertJsonPath('fields.hobbies.options', ['protected', 'owner_only'])
        ->assertJsonPath('fields.hobbies.authorized_visibility', 'catalog')
        ->assertJsonPath('fields.hobbies.effective_visibility', $hasOwnerRestriction ? 'owner_only' : 'protected')
        ->assertJsonPath('state_token', $token);
    expect($state->refresh()->getRawOriginal())->toBe($before);

    Config::set('taaruf_cv_visibility.maximum_visibility', cvVisibilityMaximums());
    $this->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('preferences.hobbies', 'catalog')
        ->assertJsonPath('fields.hobbies.effective_visibility', $hasOwnerRestriction ? 'owner_only' : 'catalog')
        ->assertJsonPath('state_token', $token);
    expect($state->refresh()->getRawOriginal())->toBe($before);
})->with([
    'without an intervening owner restriction' => [false],
    'with an accumulated owner restriction' => [true],
]);

test('a returned preference map accepts unrelated edits under a tighter policy', function (bool $restrictionOnly) {
    $state = cvVisibilityWithCatalogPreference($this->owner);
    if ($restrictionOnly) {
        $this->owner->update(['date_of_birth' => User::ageCalendarDate()->subYears(18)->toDateString()]);
    }
    $before = $state->getRawOriginal();
    $token = $state->stateToken();
    Config::set('taaruf_cv_visibility.maximum_visibility', [...cvVisibilityMaximums(), 'hobbies' => 'protected']);
    $read = $this->actingAs($this->owner)->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('restriction_only', $restrictionOnly)
        ->assertJsonPath('state_token', $token);

    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => ['hobbies' => 'catalog'],
    ])->assertUnprocessable()->assertJsonValidationErrors('desired_visibility.hobbies');
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => ['about' => 'owner_only'],
    ])->assertUnprocessable()->assertJsonValidationErrors('desired_visibility');
    expect($state->refresh()->getRawOriginal())->toBe($before);

    $saved = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => [...$read->json('preferences'), 'education' => 'owner_only'],
    ])->assertOk()
        ->assertJsonPath('preferences.hobbies', 'protected')
        ->assertJsonPath('fields.hobbies.effective_visibility', 'protected')
        ->assertJsonPath('fields.education.effective_visibility', 'owner_only')
        ->assertJsonPath('publication_version', 1);
    $state->refresh();
    expect($state->getRawOriginal('snapshot'))->toBe($before['snapshot'])
        ->and($state->visibility_restrictions)->toBe(['hobbies' => 'protected', 'education' => 'owner_only']);
    $after = $state->getRawOriginal();

    Config::set('taaruf_cv_visibility.maximum_visibility', cvVisibilityMaximums());
    $this->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('fields.hobbies.effective_visibility', 'protected');
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => ['hobbies' => 'catalog', 'education' => 'owner_only'],
    ])->assertConflict()->assertJsonValidationErrors('visibility_conflict');
    expect($state->refresh()->getRawOriginal())->toBe($after);

    $widened = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $saved->json('state_token'), 'preferences' => ['hobbies' => 'catalog', 'education' => 'owner_only'],
    ]);
    if ($restrictionOnly) {
        $widened->assertForbidden();
        expect($state->refresh()->getRawOriginal())->toBe($after);
    } else {
        $widened->assertOk()
            ->assertJsonPath('fields.hobbies.desired_visibility', 'catalog')
            ->assertJsonPath('fields.hobbies.effective_visibility', 'protected')
            ->assertJsonPath('fields.hobbies.expansion_requires_republication', true);
        expect($state->refresh()->visibility_restrictions)
            ->toBe(['hobbies' => 'protected', 'education' => 'owner_only']);
    }
})->with([
    'eligible author' => [false],
    'restriction-only author' => [true],
]);

test('failed token and preference validation preserve the previous privacy state', function () {
    $token = $this->actingAs($this->owner)->putJson(route('cv.visibility.update'), [
        'state_token' => null, 'preferences' => ['hobbies' => 'protected'],
    ])->assertOk()->json('state_token');
    $before = CvPublication::query()->sole()->getRawOriginal();

    foreach ([
        [['preferences' => []], 'payload.state_token'],
        [['state_token' => 'invalid', 'preferences' => []], 'payload.state_token'],
        [['state_token' => $token, 'preferences' => ['about' => 'owner_only']], 'desired_visibility'],
        [['state_token' => $token, 'preferences' => ['unknown' => 'owner_only']], 'desired_visibility'],
        [['state_token' => $token, 'preferences' => ['hobbies' => 'public']], 'desired_visibility.hobbies'],
        [['state_token' => $token, 'preferences' => ['education' => 'catalog']], 'desired_visibility.education'],
    ] as [$payload, $field]) {
        $this->putJson(route('cv.visibility.update'), $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($field);
    }

    expect(CvPublication::query()->sole()->getRawOriginal())->toBe($before);
});

test('restricting and expanding preferences preserves the snapshot and only republishes explicitly', function () {
    $state = cvVisibilityPublish($this->owner);
    $snapshot = $state->snapshot;
    $publishedAt = $state->published_at;
    $token = $state->stateToken();
    $this->actingAs($this->owner);

    foreach ([
        [['hobbies' => 'protected'], 'protected', 'protected', false],
        [[], 'catalog', 'protected', true],
        [['hobbies' => 'owner_only'], 'owner_only', 'owner_only', false],
        [['hobbies' => 'protected'], 'protected', 'owner_only', true],
    ] as [$preferences, $desired, $effective, $pending]) {
        $saved = $this->putJson(route('cv.visibility.update'), [
            'state_token' => $token, 'preferences' => (object) $preferences,
        ])->assertOk()
            ->assertJsonPath('fields.hobbies.desired_visibility', $desired)
            ->assertJsonPath('fields.hobbies.authorized_visibility', 'catalog')
            ->assertJsonPath('fields.hobbies.effective_visibility', $effective)
            ->assertJsonPath('fields.hobbies.expansion_requires_republication', $pending)
            ->assertJsonPath('publication_version', 1);
        $token = $saved->json('state_token');
    }

    expect($state->refresh()->snapshot)->toBe($snapshot)
        ->and($state->published_at->equalTo($publishedAt))->toBeTrue();
    $republished = cvVisibilityLifecycle()->publish($this->owner, 1, $token)->refresh();
    expect($republished->publication_version)->toBe(2)
        ->and($republished->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Protected);
});

test('withdrawal and republication invalidate stale visibility writes without exposing retained content', function () {
    $state = cvVisibilityPublish($this->owner);
    $snapshot = $state->snapshot;
    $beforeWithdrawal = $state->stateToken();
    $withdrawn = cvVisibilityLifecycle()->withdraw($this->owner, $beforeWithdrawal)->refresh();
    $this->actingAs($this->owner)->putJson(route('cv.visibility.update'), [
        'state_token' => $beforeWithdrawal, 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertConflict()->assertJsonValidationErrors('visibility_conflict');

    $afterTightening = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $withdrawn->stateToken(), 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertOk()->assertJsonPath('status', 'withdrawn')->assertJsonPath('publication_version', 1)
        ->assertJsonPath('fields.hobbies.effective_visibility', 'owner_only')
        ->assertJsonMissingPath('snapshot')->assertJsonMissingPath('draft')->assertDontSee('Perkenalan privat untuk fixture: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.')
        ->json('state_token');
    expect($state->refresh()->snapshot)->toBe($snapshot)
        ->and($state->withdrawn_at->equalTo($withdrawn->withdrawn_at))->toBeTrue();

    cvVisibilityLifecycle()->publish($this->owner, 1, $afterTightening);
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $afterTightening, 'preferences' => [],
    ])->assertConflict()->assertJsonValidationErrors('visibility_conflict');
    expect($state->refresh()->desired_visibility)->toBe(['hobbies' => 'owner_only'])
        ->and($state->publication_version)->toBe(2);
});

test('visibility changes stay independent of draft writes and remain available after losing publication eligibility', function () {
    $this->owner->update(['is_verified' => true]);
    $state = cvVisibilityPublish($this->owner);
    $before = $state->stateToken();
    $snapshot = $state->snapshot;
    $this->owner->update(['is_verified' => false, 'location' => null]);

    $this->actingAs($this->owner)->putJson(route('cv.update'), [
        'lock_version' => 1, 'answers' => ['about' => 'Edited private draft: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'],
    ])->assertNoContent();
    $this->getJson(route('cv.edit'))->assertOk()->assertJsonMissingPath('snapshot')
        ->assertJsonMissingPath('preferences')->assertJsonPath('draft.lock_version', 2);

    expect(app()->bound(CvPublicationAuthority::class))->toBeFalse();
    $this->getJson(route('cv.visibility.edit'))->assertOk()->assertJsonPath('state_token', $before);
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $before, 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertOk()->assertJsonPath('publication_version', 1)
        ->assertJsonPath('fields.hobbies.effective_visibility', 'owner_only');
    expect($state->refresh()->snapshot)->toBe($snapshot);
});

test('an owner barred from authoring can tighten an existing snapshot but cannot widen preferences', function (array $attributes) {
    $state = cvVisibilityPublish($this->owner);
    $this->owner->update($attributes);
    $this->actingAs($this->owner)->getJson(route('cv.edit'))->assertForbidden();
    $this->getJson(route('cv.visibility.edit'))->assertOk()->assertJsonPath('restriction_only', true);
    $token = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $state->stateToken(), 'preferences' => ['hobbies' => 'protected'],
    ])->assertOk()
        ->assertJsonPath('restriction_only', true)
        ->assertJsonPath('fields.hobbies.options', ['protected', 'owner_only'])
        ->assertJsonPath('fields.hobbies.effective_visibility', 'protected')->json('state_token');
    $before = $state->refresh()->getRawOriginal();

    $this->putJson(route('cv.visibility.update'), [
        'state_token' => $token, 'preferences' => [],
    ])->assertForbidden();
    expect($state->refresh()->getRawOriginal())->toBe($before);
})->with([
    'known underage' => [['date_of_birth' => User::ageCalendarDate()->subYears(18)->toDateString()]],
]);

test('the restriction exception cannot create a preference row for an underage owner without a snapshot', function () {
    $this->owner->update(['date_of_birth' => User::ageCalendarDate()->subYears(18)->toDateString()]);
    $this->actingAs($this->owner)->getJson(route('cv.visibility.edit'))->assertForbidden();
    $this->putJson(route('cv.visibility.update'), [
        'state_token' => null, 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertForbidden();
    $this->assertDatabaseEmpty('cv_publications');
});

test('sanctions prevent even restriction-only changes to existing snapshots', function (string $sanction) {
    $state = cvVisibilityPublish($this->owner);
    $before = $state->getRawOriginal();
    $this->owner->update($sanction === 'ban' ? ['is_blocked' => true] : ['suspended_until' => now()->addDay()]);
    $this->actingAs($this->owner)->putJson(route('cv.visibility.update'), [
        'state_token' => $state->stateToken(), 'preferences' => ['hobbies' => 'owner_only'],
    ])->assertRedirect(route('login'));
    $this->assertGuest();
    expect($state->refresh()->getRawOriginal())->toBe($before);
})->with(['ban', 'suspension']);
