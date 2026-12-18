<?php

use App\Actions\Directory\VisibleCandidates;
use App\Models\ChatRoom;
use App\Models\CvPublication;
use App\Models\Guardian;
use App\Models\Role;
use App\Models\User;
use App\Support\AccountProgress;
use Database\Seeders\AdminPanelSeeder;
use Database\Seeders\ZawjanSeeder;
use Inertia\Testing\AssertableInertia as Assert;

test('team directory fixtures use the three shared roles and a moderator reviewer', function () {
    config([
        'team_testing.synthetic_identity' => true,
        'team_testing.cv_publication' => true,
        'team_testing.discovery' => true,
    ]);
    $this->seed();

    expect(Role::orderBy('name')->pluck('name')->all())->toBe(['candidate', 'guardian', 'moderator']);
    $this->assertDatabaseCount('cv_publications', 3);

    $directory = app(VisibleCandidates::class);
    foreach ([
        'ahmad@example.com' => ['Fatimah Zahra'],
        'fatimah@example.com' => ['Ahmad Fauzi', 'Umar Faruq'],
        'umar@example.com' => ['Fatimah Zahra'],
    ] as $email => $expectedNames) {
        $candidate = User::where('email', $email)->sole();
        $review = $candidate->kycVerifications()->sole();

        expect($candidate->accountRole())->toBe('candidate')
            ->and($review->status)->toBe('approved')
            ->and($review->reviewer->isModerator())->toBeTrue();

        $draft = $candidate->cvDraft()->sole();
        $publication = CvPublication::whereBelongsTo($candidate, 'user')->sole();
        expect($publication->snapshot['answers'])->toEqual($draft->answers)
            ->and($publication->snapshot['authorized_visibility']['maritalStatus'])->toBe('owner_only');

        $page = $directory->execute($candidate, education: 'Sarjana');
        expect($page['state'])->toBe('available')
            ->and(array_column($page['candidates'], 'displayName'))->toEqualCanonicalizing($expectedNames);
        foreach ($page['candidates'] as $card) {
            $detail = $directory->show($candidate, (string) $card['id']);
            expect(array_keys($card))->toEqualCanonicalizing(['id', 'displayName', 'city', 'education', 'occupation'])
                ->and($detail['state'])->toBe('visible')
                ->and($detail['candidate'])->toBe($card);
        }
    }
});

test('seeded conversations preserve their participants, history and stage permissions', function () {
    $this->withoutVite();
    $this->seed();

    $accounts = User::where('email', 'like', '%@halalin.test')->get()->keyBy('email');
    $account = fn (string $key) => $accounts[$key.'@halalin.test'];
    expect($accounts)->toHaveCount(8);

    foreach ([
        [2, 'zayd', 'khadijah', ['wali.zayd', 'wali.khadijah', 'wali.zayd']],
        [3, 'umar', 'fathimah', ['wali.umar', 'umar', 'fathimah', 'umar', 'fathimah']],
    ] as [$stage, $sender, $receiver, $authors]) {
        $room = ChatRoom::whereHas('interest', fn ($query) => $query
            ->where('sender_id', $account($sender)->id)
            ->where('receiver_id', $account($receiver)->id))->sole();

        expect($room->status)->toBe('unlocked')
            ->and($room->interest->current_stage)->toBe($stage);

        $messages = $room->messages()->oldest()->get();
        expect($messages)->toHaveCount(count($authors));
        foreach ($authors as $i => $author) {
            expect($messages[$i]->sender_id)->toBe($account($author)->id)
                ->and($messages[$i]->sender_role)->toBe($account($author)->role->name);
        }

        foreach ([$sender, $receiver] as $key) {
            $candidate = $account($key);
            $guardian = $account('wali.'.$key);
            expect(Guardian::wardIdsFor($guardian->id)->all())->toBe([$candidate->id])
                ->and($candidate->can('view', $room))->toBeTrue()
                ->and($guardian->can('view', $room))->toBeTrue()
                ->and($candidate->can('sendMessage', $room))->toBe($stage === 3)
                ->and($guardian->can('sendMessage', $room))->toBe($stage === 2);
        }

        $outsider = $account($stage === 2 ? 'umar' : 'wali.zayd');
        expect($outsider->can('view', $room))->toBeFalse()
            ->and($outsider->can('sendMessage', $room))->toBeFalse();

        $writer = $account($stage === 2 ? 'wali.'.$sender : $sender);
        $this->actingAs($writer)->get(route('chat', $room))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('chat/page')
                ->where('room.canSendMessage', true)->has('initialMessages', count($authors)));
    }
});

test('demo candidates and guardians have complete profiles with age-consistent birth dates', function () {
    $this->seed();

    $members = User::with('role')->whereHas('role', fn ($query) => $query
        ->whereIn('name', ['candidate', 'guardian']))->get();

    expect($members)->not->toBeEmpty();
    foreach ($members as $member) {
        expect($member->date_of_birth)->not->toBeNull()
            ->and($member->age)->toBe((string) $member->getRawOriginal('age'))
            ->and($member->gender)->toBeIn(['male', 'female'])
            ->and(AccountProgress::for($member)['profileComplete'])->toBeTrue();
    }
});

test('scenario links survive existing account, interest and room IDs', function () {
    $this->seed(AdminPanelSeeder::class);
    $this->seed(ZawjanSeeder::class);

    $umar = User::where('email', 'umar@halalin.test')->sole();
    $room = ChatRoom::whereHas('interest', fn ($query) => $query->where('sender_id', $umar->id))->sole();

    expect($room->messages()->count())->toBe(5)
        ->and($room->messages()->where('sender_id', $umar->id)->count())->toBe(2);
});
