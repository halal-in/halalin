<?php

use App\Actions\Cv\CvPublicationLifecycle;
use App\Actions\Directory\VisibleCandidates;
use App\Domain\Cv\CvAudience;
use App\Domain\Cv\CvPublicationAuthority;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Domain\Directory\DirectoryEligibility;
use App\Models\CvPublication;
use App\Models\Interest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;

final class DirectoryTestEligibility implements DirectoryEligibility
{
    public bool $available = true;

    /** @var array<int, list<int>> */
    public array $visibleTo = [];

    /** @var array<int, string> */
    public array $identities = [];

    public function isAvailable(): bool
    {
        return $this->available;
    }

    public function canView(User $viewer): bool
    {
        return isset($this->visibleTo[$viewer->id]);
    }

    public function discoverableUsers(User $viewer): Builder
    {
        return User::query()->whereKey($this->visibleTo[$viewer->id] ?? []);
    }

    public function catalogIdentity(User $viewer, CvPublication $publication): ?string
    {
        return $this->identities[$publication->user_id] ?? null;
    }
}

function directoryFixtureMaximums(): array
{
    return array_replace(
        array_fill_keys(array_keys(CvPublicationContentValidator::fields()), CvAudience::OwnerOnly->value),
        array_fill_keys(['displayName', 'city', 'about', 'education', 'occupation'], CvAudience::Catalog->value),
    );
}

function directoryFixturePublication(User $owner, array $answers = []): CvPublication
{
    $owner->cvDraft()->create([
        'lock_version' => 1,
        'answers' => array_replace([
            'maritalStatus' => 'Belum pernah menikah',
            'about' => 'Perkenalan yang disetujui: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
            'education' => 'Sarjana',
            'occupation' => 'Arsitek profesional',
            'readiness' => 'Kesiapan pribadi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.',
            'criteria' => 'Kriteria pribadi: pasangan yang beriman, setia, dan menghargai keluarga besar.',
            'relocation' => 'Didiskusikan bersama',
        ], $answers),
    ]);

    app(DirectoryEligibility::class)->identities[$owner->id] = 'Calon yang disetujui';

    return app(CvPublicationLifecycle::class)->publish($owner, 1, null);
}

beforeEach(function () {
    $this->withoutVite();
    config([
        'app.key' => 'base64:'.base64_encode(random_bytes(32)),
        'inertia.ssr.enabled' => false,
        'taaruf_cv_visibility.maximum_visibility' => directoryFixtureMaximums(),
    ]);

    $this->app->instance(CvPublicationAuthority::class, new class implements CvPublicationAuthority
    {
        public function authorizePublication(User $owner): array
        {
            return directoryFixtureMaximums();
        }

        public function authorizeWithdrawal(User $owner): void {}
    });

    $this->viewer = User::factory()->candidate()->create();
    $this->eligibility = new DirectoryTestEligibility;
    $this->eligibility->visibleTo[$this->viewer->id] = [];
    $this->app->instance(DirectoryEligibility::class, $this->eligibility);
});

test('the named directory route is available to Wayfinder and requires login', function () {
    expect(route('directory.index', absolute: false))->toBe('/directory');

    $this->get(route('directory.index'))->assertRedirect(route('login'));
    $this->get(route('directory.show', 1))->assertRedirect(route('login'));
});

test('an unconfirmed viewer is redirected before directory authorization', function () {
    $this->actingAs(User::factory()->unverified()->create())
        ->get(route('directory.index'))
        ->assertRedirect(route('verification.notice'));
});

test('a non-candidate cannot access either directory route', function (string $role) {
    $viewer = $role === 'moderator'
        ? User::factory()->moderator()->create()
        : User::factory()->create(['role_id' => Role::where('name', $role)->sole()->id]);
    $this->eligibility->visibleTo[$viewer->id] = [];
    $this->actingAs($viewer)->get(route('directory.index'))->assertForbidden();
    $this->actingAs($viewer)->get(route('directory.show', 1))->assertForbidden();
})->with(['guardian', 'moderator']);

test('sanctioned candidates are signed out instead of getting directory data', function (string $sanction) {
    $viewer = User::factory()->candidate()->create($sanction === 'blocked'
        ? ['is_blocked' => true]
        : ['suspended_until' => now()->addDay()]);
    $this->actingAs($viewer)->get(route('directory.index'))->assertRedirect(route('login'));
})->with(['blocked', 'suspended']);

test('a participant without viewer eligibility is forbidden even when the directory is available', function () {
    $this->actingAs(User::factory()->candidate()->create())->get(route('directory.index'))->assertForbidden();
});

test('the directory returns only approved snapshot fields and a minimal viewer identity', function () {
    $owner = User::factory()->candidate()->create([
        'name' => 'Nama Saat Publikasi',
        'location' => 'Bandung',
        'date_of_birth' => '1990-11-02',
        'phone_number' => '081234567890',
        'email' => 'private-candidate@example.test',
        'occupation' => 'Pekerjaan pribadi',
    ]);
    $publication = directoryFixturePublication($owner);
    $owner->update(['name' => 'Nama Profil Terbaru', 'location' => 'Domisili Profil Terbaru']);
    $owner->userPhotos()->create(['photo_url' => 'https://example.test/private-photo']);
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];

    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertOk()
        ->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertViewHas('page.encryptHistory', true)
        ->assertInertia(fn (Assert $page) => $page
            ->component('directory/index')
            ->where('directory.state', 'available')
            ->where('directory.candidates', [[
                'id' => $publication->id,
                'displayName' => 'Calon yang disetujui',
                'city' => 'Bandung',
                'summary' => 'Perkenalan yang disetujui: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
                'education' => 'Sarjana',
                'occupation' => 'Arsitek profesional',
            ]])
            ->where('auth.user.id', $this->viewer->id)
            ->missing('auth.user.email')
            ->etc())
        ->assertDontSee('Nama Saat Publikasi')
        ->assertDontSee('Nama Profil Terbaru')
        ->assertDontSee('Domisili Profil Terbaru')
        ->assertDontSee('Kriteria pribadi: pasangan yang beriman, setia, dan menghargai keluarga besar.')
        ->assertDontSee('private-candidate@example.test')
        ->assertDontSee('081234567890')
        ->assertDontSee('1990-11-02')
        ->assertDontSee('private-photo');
});

test('the directory excludes self, ineligible targets, drafts, withdrawn and unpublished records', function () {
    $allowed = User::factory()->candidate()->create();
    $expected = directoryFixturePublication($allowed);
    directoryFixturePublication($this->viewer);
    $hidden = User::factory()->candidate()->create(['name' => 'Target Tidak Berizin']);
    directoryFixturePublication($hidden);
    $blocked = User::factory()->candidate()->create(['is_blocked' => true]);
    directoryFixturePublication($blocked);
    $unconfirmed = User::factory()->candidate()->unverified()->create();
    directoryFixturePublication($unconfirmed);
    $draft = User::factory()->candidate()->create();
    $draft->cvDraft()->create(['lock_version' => 1, 'answers' => ['about' => 'Private draft: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.']]);
    $withdrawn = User::factory()->candidate()->create();
    $withdrawnPublication = directoryFixturePublication($withdrawn);
    app(CvPublicationLifecycle::class)->withdraw($withdrawn, $withdrawnPublication->stateToken());
    $unpublished = User::factory()->candidate()->create();
    $record = new CvPublication;
    $record->user()->associate($unpublished);
    $record->save();

    // Deliberately include some accounts that the directory's baseline must reject.
    $this->eligibility->visibleTo[$this->viewer->id] = [
        $allowed->id, $this->viewer->id, $blocked->id, $unconfirmed->id,
        $draft->id, $withdrawn->id, $unpublished->id,
    ];

    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('directory.candidates', 1)
            ->where('directory.candidates.0.id', $expected->id)
            ->etc())
        ->assertDontSee('Target Tidak Berizin');
});

test('owner restrictions and current maximums hide fields without exposing contact text', function () {
    $owner = User::factory()->candidate()->create(['name' => 'Nama Disetujui', 'location' => 'Kota Terbatas']);
    $publication = directoryFixturePublication($owner, ['about' => 'Silakan hubungi hidden@example.test atau 0812-3456-7890 untuk berkenalan lebih lanjut.']);
    $publication->setVisibilityPreferences(['education' => 'owner_only', 'occupation' => 'owner_only'], directoryFixtureMaximums());
    $publication->save();
    config(['taaruf_cv_visibility.maximum_visibility.city' => 'protected']);

    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];

    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertInertia(fn (Assert $page) => $page->where('directory.candidates', [[
            'id' => $publication->id,
            'displayName' => 'Calon yang disetujui',
        ]])->etc())
        ->assertDontSee('hidden@example.test')
        ->assertDontSee('Kota Terbatas');
});

test('missing or invalid dependency contracts return unavailable without querying publications', function (string $missing) {
    $owner = User::factory()->candidate()->create(['name' => 'Identitas Yang Tidak Boleh Keluar']);
    directoryFixturePublication($owner);
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];

    match ($missing) {
        'visibility' => config(['taaruf_cv_visibility.maximum_visibility' => null]),
        'invalid visibility' => config(['taaruf_cv_visibility.maximum_visibility' => ['displayName' => 'catalog']]),
        'publication authority' => $this->app->forgetInstance(CvPublicationAuthority::class),
        'eligibility' => $this->app->forgetInstance(DirectoryEligibility::class),
        'eligibility service' => $this->eligibility->available = false,
    };

    DB::enableQueryLog();

    try {
        $this->actingAs($this->viewer)->get(route('directory.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('directory', ['state' => 'unavailable'])
                ->etc())
            ->assertDontSee('Identitas Yang Tidak Boleh Keluar');

        expect(collect(DB::getQueryLog())->pluck('query')->contains(
            fn (string $sql) => str_contains($sql, 'cv_publications'),
        ))->toBeFalse();
    } finally {
        DB::disableQueryLog();
        DB::flushQueryLog();
    }
})->with(['visibility', 'invalid visibility', 'publication authority', 'eligibility', 'eligibility service']);

test('an authorized empty directory is distinct from unavailable', function () {
    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('directory.state', 'available')
            ->where('directory.candidates', [])
            ->etc());
});

test('the same publication can be discoverable to one authorized viewer and hidden from another', function () {
    $owner = User::factory()->candidate()->create();
    $publication = directoryFixturePublication($owner);
    $otherViewer = User::factory()->candidate()->create();
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];
    $this->eligibility->visibleTo[$otherViewer->id] = [];

    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('directory.candidates.0.id', $publication->id)
            ->etc());

    $this->actingAs($otherViewer)->get(route('directory.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('directory.state', 'available')
            ->where('directory.candidates', [])
            ->etc());
});

test('the candidate read uses a single bounded query with stable ordering', function () {
    $this->freezeTime();
    $publicationIds = [];

    foreach (User::factory()->candidate()->count(25)->create(['name' => 'Calon Terbit', 'location' => 'Bandung']) as $owner) {
        $publicationIds[] = directoryFixturePublication($owner)->id;
        $this->eligibility->visibleTo[$this->viewer->id][] = $owner->id;
    }

    // The newest record may not be counted towards the visible 24-card window.
    $hidden = User::factory()->candidate()->create();
    $publication = directoryFixturePublication($hidden);
    $publication->visibility_restrictions = ['displayName' => 'protected'];
    $publication->save();
    $this->eligibility->visibleTo[$this->viewer->id][] = $hidden->id;

    $this->viewer->load('role');
    DB::enableQueryLog();

    try {
        $result = app(VisibleCandidates::class)->execute($this->viewer);

        expect($result['state'])->toBe('available')
            ->and(array_column($result['candidates'], 'id'))->toBe(array_slice(array_reverse($publicationIds), 0, 24))
            ->and(collect(DB::getQueryLog())->filter(fn (array $entry) => str_contains($entry['query'], 'cv_publications')))->toHaveCount(1)
            ->and(DB::getQueryLog())->toHaveCount(2);
    } finally {
        DB::disableQueryLog();
        DB::flushQueryLog();
    }

    $response = $this->actingAs($this->viewer)->get(route('directory.index'))->assertOk();
    $cursor = data_get($response->viewData('page'), 'props.directory.next');
    expect($cursor)->toBeString();
    $this->get(route('directory.index', ['cursor' => $cursor]))
        ->assertInertia(fn (Assert $page) => $page->has('directory.candidates', 1)
            ->where('directory.candidates.0.id', $publicationIds[0])
            ->where('directory.isFirstPage', false)
            ->where('directory.next', null)->etc());
    $this->get(route('directory.index', ['cursor' => $cursor, 'q' => 'Bandung']))->assertUnprocessable();
    $otherViewer = User::factory()->candidate()->create();
    $this->eligibility->visibleTo[$otherViewer->id] = [];
    $this->actingAs($otherViewer)->get(route('directory.index', ['cursor' => $cursor]))->assertUnprocessable();
});

test('search and education filters match only catalog-authorized projected values', function () {
    $public = User::factory()->candidate()->create(['location' => 'Bandung']);
    $publication = directoryFixturePublication($public, ['occupation' => 'Dokter Umum']);
    $restricted = User::factory()->candidate()->create(['location' => 'Surabaya']);
    $hidden = directoryFixturePublication($restricted, ['occupation' => 'Dokter Umum']);
    $hidden->setVisibilityPreferences(['occupation' => 'protected', 'education' => 'owner_only'], directoryFixtureMaximums());
    $hidden->save();
    $this->eligibility->visibleTo[$this->viewer->id] = [$public->id, $restricted->id];
    $this->actingAs($this->viewer);

    foreach ([
        ['q' => 'dokter'],
        ['q' => 'Bandung', 'education' => 'Sarjana'],
        ['education' => 'Sarjana'],
        ['education' => ['Sarjana', 'Magister']],
        ['education' => ['Sarjana'], 'maritalStatus' => ['Belum pernah menikah']],
    ] as $filters) {
        $this->get(route('directory.index', $filters))->assertInertia(fn (Assert $page) => $page
            ->has('directory.candidates', 1)
            ->where('directory.candidates.0.id', $publication->id)->etc());
    }
    foreach ([['q' => '%'], ['q' => '_'], ['q' => 'Surabaya', 'education' => 'Sarjana'], ['education' => ['Magister']], ['maritalStatus' => ['Cerai hidup']]] as $filters) {
        $this->get(route('directory.index', $filters))->assertInertia(fn (Assert $page) => $page
            ->where('directory.candidates', [])->where('directory.next', null)->etc());
    }
    $this->get(route('directory.index', ['education' => 'Unknown']))->assertUnprocessable();
    $this->get(route('directory.index', ['education' => ['Sarjana', 'Unknown']]))->assertUnprocessable();
    $this->get(route('directory.index', ['maritalStatus' => ['Unknown']]))->assertUnprocessable();
    $this->get(route('directory.index', ['q' => ['unexpected']]))->assertUnprocessable();
});

test('the detail route scopes by publication and uses the approved identity for its owner', function () {
    $owner = User::factory()->candidate()->create(['name' => 'Nama Legal Pribadi']);
    $publication = directoryFixturePublication($owner, ['occupation' => 'Dokter Umum', 'about' => 'Bagian katalog: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.']);
    $owner->userPhotos()->create(['photo_url' => 'https://example.test/protected-photo']);
    expect($publication->id)->not->toBe($owner->id);
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];
    $this->eligibility->identities[$owner->id] = 'Identitas terverifikasi untuk katalog';

    $this->actingAs($this->viewer)->get(route('directory.show', $publication->id))
        ->assertOk()->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertHeaderContains('Cache-Control', 'no-store')
        ->assertViewHas('page.encryptHistory', true)
        ->assertInertia(fn (Assert $page) => $page->component('directory/show')
            ->where('candidate.id', $publication->id)
            ->where('candidate.displayName', 'Identitas terverifikasi untuk katalog')
            ->where('candidate.occupation', 'Dokter Umum')
            ->missing('candidate.user_id')->missing('candidate.readiness')->etc())
        ->assertDontSee('Nama Legal Pribadi')->assertDontSee($owner->email)
        ->assertDontSee($owner->phone_number)->assertDontSee('protected-photo');

    $this->get(route('directory.show', $owner->id))->assertNotFound();
    $this->eligibility->visibleTo[$this->viewer->id] = [];
    $this->get(route('directory.show', $publication->id))->assertNotFound();
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];
    unset($this->eligibility->identities[$owner->id]);
    $this->get(route('directory.show', $publication->id))->assertNotFound();
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page
        ->where('directory.candidates', [])->where('directory.next', null)->etc());
});

test('sanctioned, legacy-role and committed targets are absent from list and detail', function () {
    $suspended = User::factory()->candidate()->create(['suspended_until' => now()->addDay()]);
    $legacy = User::factory()->create(['role_id' => Role::create(['name' => 'user'])->id]);
    $committed = User::factory()->candidate()->create();
    $eligible = User::factory()->candidate()->create(['suspended_until' => now()->subDay()]);
    $eligiblePublication = directoryFixturePublication($eligible);

    Interest::query()->create([
        'sender_id' => $committed->id, 'receiver_id' => $eligible->id, 'status' => Interest::STATUS_JEDA,
    ]);

    $this->actingAs($this->viewer);
    foreach ([$suspended, $legacy, $committed] as $owner) {
        $publication = directoryFixturePublication($owner);
        $this->eligibility->visibleTo[$this->viewer->id][] = $owner->id;
        $this->get(route('directory.show', $publication->id))->assertNotFound();
    }
    $this->eligibility->visibleTo[$this->viewer->id][] = $eligible->id;
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page
        ->has('directory.candidates', 1)
        ->where('directory.candidates.0.id', $eligiblePublication->id)->etc());
});

test('directory uses the existing commitment predicate and protects direct profile access', function (string $case, ?string $lock) {
    $owner = User::factory()->candidate()->create();
    $third = User::factory()->candidate()->create();
    $publication = directoryFixturePublication($owner);
    $this->eligibility->visibleTo[$this->viewer->id] = [$owner->id];
    $incoming = in_array($case, ['unanswered', 'accepted', 'active', 'paused'], true);
    $process = Interest::query()->create([
        'sender_id' => $incoming ? $third->id : $this->viewer->id,
        'receiver_id' => $incoming ? $this->viewer->id : $third->id,
        'status' => match ($case) {
            'active' => Interest::STATUS_LANJUT,
            'declined', 'cancelled' => Interest::STATUS_BERHENTI,
            default => Interest::STATUS_JEDA,
        },
        'current_stage' => in_array($case, ['active', 'paused'], true) ? 2 : 1,
        'receiver_approved_at' => in_array($case, ['active', 'paused', 'accepted'], true) ? now() : null,
        'response_expires_at' => $case === 'expired' ? now()->subSecond() : now()->addDay(),
        'end_type' => in_array($case, ['declined', 'cancelled'], true) ? $case : null,
    ]);

    // A later unanswered incoming submission must not replace the commitment.
    Interest::query()->create([
        'sender_id' => $third->id, 'receiver_id' => $this->viewer->id, 'status' => Interest::STATUS_JEDA,
    ]);

    $this->actingAs($this->viewer);
    if ($lock !== null) {
        $this->eligibility->available = false;
        $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page
            ->where('directory.state', 'locked')->where('directory.process.id', $process->id)
            ->where('directory.process.status', $lock)->missing('directory.candidates')->etc());
        $this->get(route('directory.show', $publication->id))->assertRedirect(route('directory.index'));
        $this->get(route('directory.index', ['q' => 'Bandung']), [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => Inertia::getVersion(),
            'X-Inertia-Partial-Component' => 'directory/index',
            'X-Inertia-Partial-Data' => 'auth',
        ])->assertOk()->assertJsonPath('props.directory.state', 'locked')
            ->assertJsonMissingPath('props.directory.candidates');
    } else {
        $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page
            ->where('directory.state', 'available')->has('directory.candidates', 1)->etc());
        $this->get(route('directory.show', $publication->id))->assertOk();
    }
})->with([
    'outgoing pending' => ['pending', 'pending'],
    'incoming unanswered' => ['unanswered', null],
    'incoming accepted' => ['accepted', 'awaiting-approval'],
    'ongoing' => ['active', 'active'],
    'ongoing paused' => ['paused', 'paused'],
    'expired' => ['expired', null],
    'declined' => ['declined', null],
    'cancelled' => ['cancelled', null],
]);

test('multi-select education filters keep candidates whose Lainnya card shows their own text', function () {
    $custom = User::factory()->candidate()->create();
    $customPublication = directoryFixturePublication($custom, ['education' => 'Lainnya', 'educationOther' => 'Pondok pesantren']);
    $graduate = User::factory()->candidate()->create();
    $graduatePublication = directoryFixturePublication($graduate);
    $hidden = User::factory()->candidate()->create();
    $hiddenPublication = directoryFixturePublication($hidden, ['education' => 'Lainnya', 'educationOther' => 'Kursus privat']);
    $hiddenPublication->setVisibilityPreferences(['education' => 'owner_only'], directoryFixtureMaximums());
    $hiddenPublication->save();
    $this->eligibility->visibleTo[$this->viewer->id] = [$custom->id, $graduate->id, $hidden->id];
    $this->actingAs($this->viewer);

    $this->get(route('directory.index', ['education' => ['Lainnya']]))->assertInertia(fn (Assert $page) => $page
        ->has('directory.candidates', 1)
        ->where('directory.candidates.0.id', $customPublication->id)
        ->where('directory.candidates.0.education', 'Pondok pesantren')->etc())
        ->assertDontSee('Kursus privat');
    $this->get(route('directory.index', ['education' => ['Sarjana', 'Lainnya']]))->assertInertia(fn (Assert $page) => $page
        ->has('directory.candidates', 2)
        ->where('directory.candidates', fn ($candidates) => collect($candidates)->pluck('id')->sort()->values()->all()
            === [$customPublication->id, $graduatePublication->id])->etc());
});
