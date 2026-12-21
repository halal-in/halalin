<?php

use App\Actions\Cv\CvPublicationLifecycle;
use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\CvPublicationConflict;
use App\Models\CvPublication;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Container\BindingResolutionException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

function lifecycleMaximums(): array
{
    return array_replace(array_fill_keys([
        'displayName', 'city', 'maritalStatus', 'education', 'occupation', 'about',
        'hobbies', 'readiness', 'timeline', 'criteria', 'relocation', 'values', 'communication',
    ], 'owner_only'), [
        'displayName' => 'catalog', 'city' => 'catalog', 'hobbies' => 'catalog', 'education' => 'protected',
    ]);
}

function lifecycleAnswers(): array
{
    return [
        'maritalStatus' => 'Belum pernah menikah',
        'about' => 'Saya ingin mengenal pasangan melalui komunikasi yang hangat, terbuka, dan penuh penghormatan.',
        'readiness' => 'Saya merasa siap menikah dan membangun rumah tangga dengan komunikasi yang sehat dan bertanggung jawab.',
        'criteria' => 'Saya mengharapkan pasangan yang beriman, setia, dapat diajak berdiskusi, dan menghargai keluarga.',
        'relocation' => 'Didiskusikan bersama',
        'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
        'hobbies' => 'Membaca dan berdiskusi bersama keluarga',
    ];
}

function lifecycleWithTestAuthority(bool $allow = true, ?array $maximums = null): CvPublicationLifecycle
{
    // This fixture exercises the lifecycle without defining production eligibility.
    return new CvPublicationLifecycle(new class($allow, $maximums ?? lifecycleMaximums()) implements CvPublicationAuthority
    {
        public function __construct(private readonly bool $allow, private readonly array $maximums) {}

        public function authorizePublication(User $owner): array
        {
            $this->requireFixtureAuthorization();

            return $this->maximums;
        }

        public function authorizeWithdrawal(User $owner): void
        {
            $this->requireFixtureAuthorization();
        }

        private function requireFixtureAuthorization(): void
        {
            if (! $this->allow) {
                throw new AuthorizationException;
            }
        }
    });
}

beforeEach(function () {
    $this->owner = User::factory()->create(['name' => 'Nama Profil', 'location' => 'Bandung']);
    $this->lifecycle = lifecycleWithTestAuthority();
});

test('initial publication records the owner draft, profile, and audience baseline', function () {
    $publishedAt = CarbonImmutable::parse('2026-12-01 04:00:00', 'UTC');
    $this->travelTo($publishedAt);
    $draft = $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 3]);
    $publication = new CvPublication;
    $publication->user()->associate($this->owner);
    $publication->setVisibilityPreferences(['hobbies' => 'protected'], lifecycleMaximums());
    $publication->save();
    $state = $publication->stateToken();

    expect(fn () => $this->lifecycle->publish($this->owner, 3, null))->toThrow(CvPublicationConflict::class);
    $snapshot = $this->lifecycle->publish($this->owner, 3, $state)->refresh();

    expect($snapshot->is($publication))->toBeTrue()
        ->and($snapshot->publication_version)->toBe(1)
        ->and($snapshot->published_at->toISOString())->toBe($publishedAt->toISOString())
        ->and($snapshot->withdrawn_at)->toBeNull()
        ->and($snapshot->snapshot['profile'])->toBe(['displayName' => 'Nama Profil', 'city' => 'Bandung'])
        ->and($snapshot->snapshot['answers'])->toBe(lifecycleAnswers())
        ->and($snapshot->snapshot['authorized_visibility']['hobbies'])->toBe('protected')
        ->and($snapshot->visibility_restrictions)->toBe([])
        ->and($draft->refresh()->answers)->toBe(lifecycleAnswers())
        ->and($draft->lock_version)->toBe(3);
    $this->assertDatabaseCount('cv_publications', 1);
});

test('initial publication rejects a missing required answer without creating publication state', function () {
    $answers = lifecycleAnswers();
    unset($answers['readiness']);
    $this->owner->cvDraft()->create(['answers' => $answers, 'lock_version' => 1]);

    try {
        $this->lifecycle->publish($this->owner, 1, null);
        $this->fail('The incomplete draft was accepted.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey('answers.readiness');
    }
    $this->assertDatabaseEmpty('cv_publications');
});

test('publication rejects a missing draft and a superseded draft version', function () {
    expect(fn () => $this->lifecycle->publish($this->owner, 0, null))->toThrow(CvPublicationConflict::class);
    $draft = $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $answers = [...lifecycleAnswers(), 'about' => 'Versi terbaru perkenalan saya mencakup niat, nilai, dan cara saya membangun hubungan yang sehat.'];
    $this->actingAs($this->owner)->putJson(route('cv.update'), ['answers' => $answers, 'lock_version' => 1])
        ->assertNoContent();

    expect(fn () => $this->lifecycle->publish($this->owner, 1, null))->toThrow(CvPublicationConflict::class);
    $this->assertDatabaseEmpty('cv_publications');
    expect($this->lifecycle->publish($this->owner, 2, null)->snapshot['answers'])->toBe($answers)
        ->and($draft->refresh()->lock_version)->toBe(2);
});

test('explicit republication replaces the snapshot with current profile and draft values', function () {
    $draft = $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $initialState = $state->stateToken();
    $state->setVisibilityPreferences(['hobbies' => 'owner_only'], lifecycleMaximums());
    $state->save();
    $state->setVisibilityPreferences([], lifecycleMaximums());
    $state->save();
    expect(fn () => $this->lifecycle->publish($this->owner, 1, $initialState))->toThrow(CvPublicationConflict::class);

    $state->setVisibilityPreferences(['hobbies' => 'protected'], lifecycleMaximums());
    $state->save();
    $this->travel(1)->minutes();
    $answers = [...lifecycleAnswers(), 'about' => 'Perkenalan terbaru saya menekankan komunikasi terbuka, tanggung jawab, dan penghormatan dalam hubungan.'];
    $this->actingAs($this->owner)->putJson(route('cv.update'), ['answers' => $answers, 'lock_version' => 1])
        ->assertNoContent();
    User::query()->whereKey($this->owner->id)->update(['name' => 'Nama Baru', 'location' => 'Jakarta']);

    expect($state->refresh()->snapshot['profile'])->toBe(['displayName' => 'Nama Profil', 'city' => 'Bandung'])
        ->and($state->snapshot['answers'])->toBe(lifecycleAnswers())
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly);

    $reviewedToken = $state->stateToken();
    $republished = $this->lifecycle->publish($this->owner, 2, $reviewedToken)->refresh();
    expect(fn () => $this->lifecycle->publish($this->owner, 2, $reviewedToken))->toThrow(CvPublicationConflict::class);
    expect($republished->is($state))->toBeTrue()
        ->and($republished->publication_version)->toBe(2)
        ->and($republished->published_at->greaterThan($state->published_at))->toBeTrue()
        ->and($republished->snapshot['profile'])->toBe(['displayName' => 'Nama Baru', 'city' => 'Jakarta'])
        ->and($republished->snapshot['answers'])->toBe($answers)
        ->and($republished->snapshot['authorized_visibility']['hobbies'])->toBe('protected')
        ->and($republished->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Protected)
        ->and($republished->visibility_restrictions)->toBe([])
        ->and($draft->refresh()->answers)->toBe($answers)
        ->and($draft->lock_version)->toBe(2);
    $this->assertDatabaseCount('cv_publications', 1);
});

test('authorized republication applies a tightened policy to historical preferences', function () {
    $draft = $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $oldToken = $state->stateToken();
    $state->setVisibilityPreferences(['hobbies' => 'catalog', 'education' => 'owner_only'], lifecycleMaximums());
    $state->save();
    $state->refresh();
    $before = $state->getRawOriginal();
    $token = $state->stateToken();
    $tightened = [...lifecycleMaximums(), 'hobbies' => 'protected'];
    $lifecycle = lifecycleWithTestAuthority(maximums: $tightened);

    expect(fn () => lifecycleWithTestAuthority(false, $tightened)->publish($this->owner, 1, $token))
        ->toThrow(AuthorizationException::class)
        ->and(fn () => $lifecycle->publish($this->owner, 1, $oldToken))->toThrow(CvPublicationConflict::class)
        ->and($state->refresh()->getRawOriginal())->toBe($before);
    $incomplete = $tightened;
    unset($incomplete['hobbies']);
    expect(fn () => lifecycleWithTestAuthority(maximums: $incomplete)->publish($this->owner, 1, $token))
        ->toThrow(ValidationException::class)
        ->and($state->refresh()->getRawOriginal())->toBe($before);

    $republished = $lifecycle->publish($this->owner, 1, $token)->refresh();
    expect($republished->publication_version)->toBe(2)
        ->and($republished->desired_visibility)->toBe(['hobbies' => 'catalog', 'education' => 'owner_only'])
        ->and($republished->snapshot['authorized_visibility']['hobbies'])->toBe('protected')
        ->and($republished->snapshot['authorized_visibility']['education'])->toBe('owner_only')
        ->and($republished->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::Protected)
        ->and($draft->refresh()->answers)->toBe(lifecycleAnswers())
        ->and($draft->lock_version)->toBe(1);
});

test('invalid republication preserves the old snapshot, version, and privacy restrictions', function () {
    $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $state->setVisibilityPreferences(['hobbies' => 'owner_only'], lifecycleMaximums());
    $state->save();
    $state->setVisibilityPreferences(['hobbies' => 'catalog'], lifecycleMaximums());
    $state->save();
    $before = $state->refresh()->getRawOriginal();
    $this->actingAs($this->owner)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Draf parsial yang cukup panjang untuk diuji namun belum memiliki seluruh jawaban wajib.'], 'lock_version' => 1,
    ])->assertNoContent();

    expect(fn () => $this->lifecycle->publish($this->owner, 2, $state->stateToken()))->toThrow(ValidationException::class);
    expect($state->refresh()->getRawOriginal())->toBe($before)
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly);
});

test('withdrawal preserves content and restrictions and a fresh republication can restore the lifecycle', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-01 04:00:00', 'UTC'));
    $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $state->setVisibilityPreferences(['hobbies' => 'owner_only'], lifecycleMaximums());
    $state->save();
    $activeToken = $state->stateToken();
    $withdrawnAt = CarbonImmutable::parse('2026-12-01 04:10:00', 'UTC');
    $this->travelTo($withdrawnAt);
    $withdrawn = $this->lifecycle->withdraw($this->owner, $activeToken)->refresh();

    expect($withdrawn->withdrawn_at->toISOString())->toBe($withdrawnAt->toISOString())
        ->and($withdrawn->publication_version)->toBe(1)
        ->and($withdrawn->snapshot)->toBe($state->snapshot)
        ->and($withdrawn->visibility_restrictions)->toBe(['hobbies' => 'owner_only'])
        ->and(fn () => $this->lifecycle->publish($this->owner, 1, $activeToken))->toThrow(CvPublicationConflict::class);

    $withdrawnToken = $withdrawn->stateToken();
    $this->travel(1)->minutes();
    expect($this->lifecycle->withdraw($this->owner, $withdrawnToken)->refresh()->getRawOriginal())
        ->toBe($withdrawn->getRawOriginal());

    $republished = $this->lifecycle->publish($this->owner, 1, $withdrawnToken)->refresh();
    expect($republished->withdrawn_at)->toBeNull()
        ->and($republished->publication_version)->toBe(2)
        ->and($republished->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly)
        ->and(fn () => $this->lifecycle->withdraw($this->owner, $withdrawnToken))->toThrow(CvPublicationConflict::class);
});

test('withdrawal requires an existing snapshot', function () {
    $state = new CvPublication;
    $state->user()->associate($this->owner);
    $state->save();

    expect(fn () => $this->lifecycle->withdraw($this->owner, $state->stateToken()))->toThrow(CvPublicationConflict::class);
    expect($state->refresh()->withdrawn_at)->toBeNull()
        ->and($state->publication_version)->toBe(0);
});

test('a failed database write rolls back the tentative replacement snapshot and restrictions', function () {
    $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $state->setVisibilityPreferences(['hobbies' => 'owner_only'], lifecycleMaximums());
    $state->save();
    $state->setVisibilityPreferences([], lifecycleMaximums());
    $state->save();
    $before = $state->refresh()->getRawOriginal();
    DB::unprepared("CREATE TRIGGER reject_cv_republication AFTER UPDATE ON cv_publications BEGIN SELECT RAISE(FAIL, 'Simulated storage failure'); END;");

    expect(fn () => $this->lifecycle->publish($this->owner, 1, $state->stateToken()))->toThrow(QueryException::class);
    expect($state->refresh()->getRawOriginal())->toBe($before)
        ->and($state->visibilityCeiling('hobbies', CvAudience::Catalog))->toBe(CvAudience::OwnerOnly);
});

test('default CV settings allow private drafts without granting a catalog audience', function () {
    $owner = User::factory()->candidate()->create(['is_verified' => true, 'gender' => 'female']);
    $this->actingAs($owner)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Jawaban pribadi yang cukup panjang untuk disimpan sebagai draf pengenal singkat.'], 'lock_version' => 0,
    ])->assertNoContent();

    $this->getJson(route('cv.visibility.edit'))->assertServiceUnavailable();
    $this->putJson(route('cv.visibility.update'), [
        'preferences' => ['hobbies' => 'catalog'], 'state_token' => null,
    ])->assertServiceUnavailable();
    $this->assertDatabaseEmpty('cv_publications');
    $this->getJson(route('cv.edit'))->assertOk()->assertJsonPath(
        'draft.answers.about',
        'Jawaban pribadi yang cukup panjang untuk disimpan sebagai draf pengenal singkat.',
    );
});

test('the lifecycle has no production authority binding or authorization fallback', function () {
    expect(app()->bound(CvPublicationAuthority::class))->toBeFalse()
        ->and(fn () => app(CvPublicationLifecycle::class))->toThrow(BindingResolutionException::class);

    $this->owner->cvDraft()->create(['answers' => lifecycleAnswers(), 'lock_version' => 1]);
    $deny = lifecycleWithTestAuthority(false);
    expect(fn () => $deny->publish($this->owner, 1, null))->toThrow(AuthorizationException::class);
    $this->assertDatabaseEmpty('cv_publications');
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $before = $state->refresh()->getRawOriginal();
    expect(fn () => $deny->withdraw($this->owner, $state->stateToken()))->toThrow(AuthorizationException::class);
    expect($state->refresh()->getRawOriginal())->toBe($before);
});

test('publication state and tokens remain owner-scoped and private draft responses expose no snapshot', function () {
    $publishedAnswer = 'Saya berkomunikasi secara terbuka, tenang, dan menghargai pendapat pasangan.';
    $this->owner->cvDraft()->create([
        'answers' => [...lifecycleAnswers(), 'communication' => $publishedAnswer], 'lock_version' => 1,
    ]);
    $state = $this->lifecycle->publish($this->owner, 1, null);
    $this->actingAs($this->owner)->putJson(route('cv.update'), [
        'answers' => ['about' => 'Draf pribadi yang terpisah dan cukup panjang untuk disimpan tanpa menyingkap publikasi.'], 'lock_version' => 1,
    ])->assertNoContent();
    $this->getJson(route('cv.edit'))->assertOk()->assertJsonMissingPath('snapshot')->assertDontSee($publishedAnswer);

    $other = User::factory()->create();
    $this->actingAs($other)->getJson(route('cv.edit'))->assertOk()->assertJsonPath('draft.lock_version', 0)
        ->assertDontSee($publishedAnswer);
    expect(fn () => $this->lifecycle->withdraw($other, $state->stateToken()))->toThrow(CvPublicationConflict::class);
    expect($state->refresh()->withdrawn_at)->toBeNull()
        ->and($state->toJson())->not->toContain($publishedAnswer);
});
