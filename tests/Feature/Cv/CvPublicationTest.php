<?php

use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Models\CvPublication;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

function cvPublicationMaximums(): array
{
    // Fixture values exercise all audiences without setting production field policy.
    return array_replace(array_fill_keys([
        'displayName', 'city', 'maritalStatus', 'education', 'occupation', 'about',
        'hobbies', 'readiness', 'timeline', 'criteria', 'relocation', 'values', 'communication',
    ], 'owner_only'), [
        'displayName' => 'catalog',
        'city' => 'catalog',
        'maritalStatus' => 'protected',
        'education' => 'protected',
        'occupation' => 'catalog',
        'hobbies' => 'catalog',
    ]);
}

function cvPublicationAnswers(): array
{
    return [
        'maritalStatus' => 'Belum pernah menikah',
        'about' => 'Perkenalan: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
        'readiness' => 'Siap berdiskusi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.',
        'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
        'relocation' => 'Didiskusikan bersama',
        'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
    ];
}

function cvPublicationState(User $owner): CvPublication
{
    $publication = new CvPublication;
    $publication->user()->associate($owner);

    return $publication;
}

test('publication content validation uses the questionnaire and authoritative profile values', function () {
    $owner = new User(['name' => '  Nama Profil ', 'location' => ' Bandung ', 'is_verified' => false]);
    $content = CvPublicationContentValidator::validate($owner, [
        ...cvPublicationAnswers(), 'about' => ' Perkenalan: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka. ', 'values' => ' ',
    ], cvPublicationMaximums(), ['hobbies' => 'protected']);

    expect($content['profile'])->toBe(['displayName' => 'Nama Profil', 'city' => 'Bandung'])
        ->and($content['answers'])->toBe(cvPublicationAnswers())
        ->and($content['authorized_visibility']['maritalStatus'])->toBe('protected')
        ->and($content['authorized_visibility']['hobbies'])->toBe('protected')
        ->and(array_keys($content))->toBe(['answers', 'profile', 'authorized_visibility']);
});

test('publication content rejects incomplete or malformed answers and profile values', function () {
    $owner = new User(['name' => str_repeat('é', 41), 'location' => null]);
    $answers = [
        'about' => str_repeat('a', 601), 'readiness' => ' ', 'maritalStatus' => 'Sudah menikah',
        'relocation' => ['invalid'], 'displayName' => 'Override', 'unexpected' => 'Invalid',
    ];

    try {
        CvPublicationContentValidator::validate($owner, $answers, cvPublicationMaximums(), []);
        $this->fail('Incomplete publication content was accepted.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKeys([
            'answers', 'answers.about', 'answers.readiness', 'answers.maritalStatus',
            'answers.relocation', 'answers.criteria', 'profile.displayName', 'profile.city',
        ]);
    }
});

test('publication visibility requires a complete system map and valid optional restrictions', function (string $error, array $preferences, array $overrides) {
    $maximums = array_replace(cvPublicationMaximums(), $overrides);
    if ($error === 'maximum_visibility.hobbies') {
        unset($maximums['hobbies']);
    }

    try {
        CvPublicationContentValidator::validateVisibility($maximums, $preferences);
        $this->fail('Invalid visibility was accepted.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey($error);
    }
})->with([
    'required field override' => ['desired_visibility', ['about' => 'owner_only'], []],
    'unknown field' => ['desired_visibility', ['unknown' => 'owner_only'], []],
    'too broad' => ['desired_visibility.education', ['education' => 'catalog'], []],
    'invalid preference' => ['desired_visibility.hobbies', ['hobbies' => 'public'], []],
    'invalid system maximum' => ['maximum_visibility.city', [], ['city' => 'public']],
    'missing system maximum' => ['maximum_visibility.hobbies', [], []],
]);

test('a stored snapshot copies the profile and stays independent from private draft edits', function () {
    $owner = User::factory()->create(['name' => 'Nama Awal', 'location' => 'Bandung']);
    $draft = $owner->cvDraft()->create(['answers' => cvPublicationAnswers(), 'lock_version' => 1]);
    $publication = cvPublicationState($owner);
    $publication->recordSnapshot($draft->answers, cvPublicationMaximums(), CarbonImmutable::parse('2026-12-01 04:00:00', 'UTC'));
    $publication->save();

    $this->actingAs($owner)->putJson(route('cv.update'), ['answers' => ['about' => 'Draft update: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'], 'lock_version' => 1])
        ->assertNoContent();
    $owner->update(['name' => 'Nama Baru', 'location' => 'Jakarta']);

    expect($draft->refresh()->answers)->toBe(['about' => 'Draft update: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.'])
        ->and($draft->lock_version)->toBe(2)
        ->and($publication->refresh()->snapshot['answers'])->toBe(cvPublicationAnswers())
        ->and($publication->snapshot['profile'])->toBe(['displayName' => 'Nama Awal', 'city' => 'Bandung'])
        ->and($publication->publication_version)->toBe(1)
        ->and($publication->published_at->toDateTimeString())->toBe('2026-12-01 04:00:00')
        ->and($publication->withdrawn_at)->toBeNull();

    $publication->recordSnapshot([...cvPublicationAnswers(), ...$draft->answers], cvPublicationMaximums(), CarbonImmutable::parse('2026-12-01 04:10:00', 'UTC'));
    $publication->save();
    expect($publication->refresh()->snapshot['profile'])->toBe(['displayName' => 'Nama Baru', 'city' => 'Jakarta'])
        ->and($publication->snapshot['answers']['about'])->toBe('Draft update: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.')
        ->and($publication->publication_version)->toBe(2);
});

test('visibility narrows immediately and only a replacement snapshot can release restrictions', function () {
    $owner = User::factory()->create(['name' => 'Nama Peserta', 'location' => 'Bandung']);
    $state = cvPublicationState($owner);
    $maximums = cvPublicationMaximums();
    $publishedAt = CarbonImmutable::parse('2026-12-01 04:00:00', 'UTC');
    $answers = [...cvPublicationAnswers(), 'hobbies' => 'Membaca buku dan bersepeda pagi'];
    $state->setVisibilityPreferences(['education' => 'owner_only'], $maximums);
    $state->save();

    expect($state->refresh()->snapshot)->toBeNull()
        ->and($state->publication_version)->toBe(0)
        ->and($state->desired_visibility)->toBe(['education' => 'owner_only'])
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly);

    $state->recordSnapshot($answers, $maximums, $publishedAt);
    $state->save();
    $baseline = $state->refresh()->snapshot;
    expect($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Catalog)
        ->and($baseline['authorized_visibility']['education'])->toBe('owner_only');

    foreach ([
        ['protected', CvAudience::Protected],
        ['catalog', CvAudience::Protected],
        ['owner_only', CvAudience::OwnerOnly],
        ['protected', CvAudience::OwnerOnly],
    ] as [$preference, $expected]) {
        $state->setVisibilityPreferences(['hobbies' => $preference], $maximums);
        $state->save();

        expect($state->refresh()->desired_visibility)->toBe(['hobbies' => $preference])
            ->and($state->snapshot)->toBe($baseline)
            ->and($state->visibility_restrictions)->toBe(['hobbies' => $expected->value])
            ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe($expected);
    }

    $state->setVisibilityPreferences([], $maximums);
    $state->save();
    expect($state->refresh()->desired_visibility)->toBe([])
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly);

    $state->recordSnapshot([...$answers, 'hobbies' => 'Berkebun dan merawat tanaman hias'], $maximums, $publishedAt->addMinute());
    $state->save();
    expect($state->refresh()->publication_version)->toBe(2)
        ->and($state->visibility_restrictions)->toBe([])
        ->and($state->snapshot['answers']['hobbies'])->toBe('Berkebun dan merawat tanaman hias')
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Catalog)
        ->and($state->visibilityCeiling('hobbies', CvAudience::Protected))->toBe(CvAudience::Protected)
        ->and($state->visibilityCeiling('hobbies', null))->toBe(CvAudience::OwnerOnly);
});

test('withdrawal retains the snapshot and its restrictions while model serialization hides private data', function () {
    $owner = User::factory()->create(['name' => 'Nama Peserta', 'location' => 'Bandung']);
    $state = cvPublicationState($owner);
    $maximums = cvPublicationMaximums();
    $publishedAt = CarbonImmutable::parse('2026-12-01 04:00:00', 'UTC');
    $answers = [...cvPublicationAnswers(), 'hobbies' => 'Membaca buku dan bersepeda pagi', 'communication' => 'Private owner-only answer tentang cara saya berkomunikasi'];
    $state->recordSnapshot($answers, $maximums, $publishedAt);
    $state->recordWithdrawal($publishedAt->addMinute());
    $state->save();
    $snapshot = $state->refresh()->snapshot;

    $state->setVisibilityPreferences(['hobbies' => 'owner_only'], $maximums);
    $state->save();
    $state->refresh()->setVisibilityPreferences(['hobbies' => 'catalog'], $maximums);
    $state->save();

    expect($state->refresh()->withdrawn_at->toDateTimeString())->toBe('2026-12-01 04:01:00')
        ->and($state->published_at->toDateTimeString())->toBe('2026-12-01 04:00:00')
        ->and($state->publication_version)->toBe(1)
        ->and($state->snapshot)->toBe($snapshot)
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly)
        ->and($state->visibilityCeiling('communication', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly)
        ->and($state->visibilityCeiling('unknown', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly)
        ->and(array_intersect(['snapshot', 'desired_visibility', 'visibility_restrictions', 'user'], array_keys($state->toArray())))->toBe([])
        ->and($state->toJson())->not->toContain('Private owner-only answer tentang cara saya berkomunikasi');

    $state->recordSnapshot($answers, $maximums, $publishedAt->addMinutes(2));
    $state->save();
    expect($state->refresh()->withdrawn_at)->toBeNull()
        ->and($state->publication_version)->toBe(2)
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Catalog);
});

test('publication state has a unique owner and follows hard account deletion', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    cvPublicationState($owner)->save();
    cvPublicationState($other)->save();

    expect(fn () => cvPublicationState($owner)->save())->toThrow(UniqueConstraintViolationException::class);

    $owner->delete();
    $this->assertDatabaseMissing('cv_publications', ['user_id' => $owner->id]);
    $this->assertDatabaseHas('cv_publications', ['user_id' => $other->id]);
});

test('an empty foundation can roll back and the additive upgrade preserves populated legacy tables', function () {
    $migration = 'database/migrations/2026_12_01_000002_create_cv_publications_table.php';
    $batch = DB::table('migrations')->where('migration', basename($migration, '.php'))->soleValue('batch');
    expect(Schema::hasTable('cv_publications'))->toBeTrue();
    $this->artisan('migrate:rollback', ['--path' => $migration, '--batch' => $batch])->assertSuccessful();
    expect(Schema::hasTable('cv_publications'))->toBeFalse();

    $owner = User::factory()->create(['name' => 'Existing participant']);
    $consent = $owner->policyConsents()->create([
        'policy_identifier' => 'fixture-policy', 'policy_version' => 'fixture-v1', 'accepted_at' => now(),
    ]);
    $draft = $owner->cvDraft()->create(['answers' => ['about' => 'Existing draft'], 'lock_version' => 3]);

    $this->artisan('migrate', ['--path' => $migration])->assertSuccessful();
    $this->assertDatabaseEmpty('cv_publications');
    $this->assertDatabaseHas('users', ['id' => $owner->id, 'name' => 'Existing participant', 'role_id' => $owner->role_id]);
    $this->assertDatabaseHas('roles', ['id' => $owner->role_id, 'name' => 'candidate']);
    $this->assertDatabaseHas('policy_consents', ['id' => $consent->id, 'user_id' => $owner->id, 'policy_version' => 'fixture-v1']);
    expect($draft->refresh()->answers)->toBe(['about' => 'Existing draft'])
        ->and($draft->lock_version)->toBe(3);
});

test('migration rollback refuses to drop stored snapshots or stored preferences', function (bool $hasSnapshot) {
    $owner = User::factory()->create(['name' => 'Nama Peserta', 'location' => 'Bandung']);
    $state = cvPublicationState($owner);
    $state->setVisibilityPreferences(['hobbies' => 'protected'], cvPublicationMaximums());
    if ($hasSnapshot) {
        $state->recordSnapshot(cvPublicationAnswers(), cvPublicationMaximums(), CarbonImmutable::now());
    }
    $state->save();

    $migration = require database_path('migrations/2026_12_01_000002_create_cv_publications_table.php');
    expect(fn () => $migration->down())->toThrow(RuntimeException::class, 'contains publication or visibility state');
    expect($state->refresh()->desired_visibility)->toBe(['hobbies' => 'protected'])
        ->and($state->snapshot !== null)->toBe($hasSnapshot);
})->with(['preferences only' => [false], 'published snapshot' => [true]]);
