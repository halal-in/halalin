<?php

use App\Models\Role;
use App\Models\User;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

test('only authenticated accounts can open or update profile settings', function () {
    $this->get(route('profile.edit'))->assertRedirect(route('login'));
    $this->patch(route('profile.update'), ['location' => 'Bandung'])->assertRedirect(route('login'));
    $this->patchJson(route('profile.update'), ['location' => 'Bandung'])->assertUnauthorized();
});

test('a confirmed owner sees only their profile and role requirements', function (string $role, array $required) {
    $owner = User::factory()->create([
        'role_id' => Role::query()->where('name', $role)->sole()->getKey(),
        'date_of_birth' => '1996-05-17',
        'phone_number' => '081234567890',
        'location' => 'Bandung',
        'gender' => 'male',
    ]);
    $other = User::factory()->create([
        'date_of_birth' => '1993-04-21',
        'phone_number' => '089999999999',
        'location' => 'Other account city',
        'gender' => 'female',
    ]);

    $this->actingAs($owner)->get(route('profile.edit', ['id' => $other->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profile.name', $owner->name)
            ->where('profile.email', $owner->email)
            ->where('profile.role', $role)
            ->where('profile.date_of_birth', '1996-05-17')
            ->where('profile.phone_number', '081234567890')
            ->where('profile.location', 'Bandung')
            ->where('profile.gender', 'male')
            ->where('profile.required_fields', $required)
            ->where('profile.can_edit_date_of_birth', true)
            ->missing('profile.is_verified')
            ->missing('auth.user.gender')
            ->missing('auth.user.date_of_birth')
            ->missing('auth.user.phone_number')
            ->missing('auth.user.location'));

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('profile')
            ->missing('auth.user.gender')
            ->missing('auth.user.date_of_birth')
            ->missing('auth.user.phone_number')
            ->missing('auth.user.location'));
})->with([
    'participant' => ['candidate', ['name', 'email', 'date_of_birth', 'phone_number', 'location', 'gender']],
    'pendamping' => ['guardian', ['name', 'email', 'date_of_birth', 'phone_number', 'location']],
]);

test('an unconfirmed account has email recovery without private profile access or edits', function () {
    $legacyName = str_repeat('a', 41);
    $user = User::factory()->unverified()->create([
        'name' => $legacyName,
        'date_of_birth' => '1996-05-17',
        'phone_number' => '081234567890',
        'location' => 'Bandung',
    ]);

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->get(route('profile.edit'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('profile', null)
            ->where('auth.user.email', $user->email)
            ->missing('auth.user.phone_number')
            ->missing('auth.user.location')
            ->missing('auth.user.date_of_birth'));

    $this->patch(route('profile.update'), ['name' => 'Changed name', 'email' => 'new@example.test'])
        ->assertRedirect(route('verification.notice'));
    $this->patchJson(route('profile.update'), ['location' => 'Bandung'])->assertForbidden();
    expect($user->refresh()->email)->not->toBe('new@example.test')
        ->and($user->location)->toBe('Bandung')
        ->and($user->name)->toBe($legacyName);

    $this->patch(route('profile.update'), ['name' => $legacyName, 'email' => 'NEW@EXAMPLE.TEST'])
        ->assertSessionHasNoErrors()->assertRedirect(route('verification.notice'));
    expect($user->refresh()->email)->toBe('new@example.test')
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->name)->toBe($legacyName);
});

test('an email-confirmed owner can edit ordinary profile information including after KYC', function () {
    $user = User::factory()->create([
        'is_verified' => true,
        'date_of_birth' => '1996-05-17',
        'age' => '34',
    ])->refresh();
    $emailConfirmedAt = $user->email_verified_at;
    $name = str_repeat('a', 40);
    $location = str_repeat('b', 40);

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patch(route('profile.update'), [
        'name' => " {$name} ", 'phone_number' => ' +62 (812)-3456 7890 ', 'location' => " {$location} ",
    ])->assertSessionHasNoErrors()->assertRedirect(route('profile.edit'));

    expect($user->refresh()->name)->toBe($name)
        ->and($user->phone_number)->toBe('+6281234567890')
        ->and($user->location)->toBe($location)
        ->and($user->email_verified_at->equalTo($emailConfirmedAt))->toBeTrue()
        ->and($user->is_verified)->toBeTrue()
        ->and($user->getRawOriginal('age'))->toBe('34')
        ->and($user->date_of_birth->toDateString())->toBe('1996-05-17');
});

test('a preliminary date of birth follows the account role age threshold', function (string $role, string $eligibleDate, string $underageDate) {
    $this->travelTo(CarbonImmutable::parse('2026-11-29 17:00:00', 'UTC'));
    $user = User::factory()->create([
        'role_id' => Role::query()->where('name', $role)->sole()->getKey(),
        'date_of_birth' => null,
        'phone_number' => null,
        'location' => null,
    ]);

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patchJson(route('profile.update'), ['date_of_birth' => $underageDate])
        ->assertUnprocessable()->assertJsonValidationErrors('date_of_birth');
    expect($user->refresh()->date_of_birth)->toBeNull();

    $this->patch(route('profile.update'), ['date_of_birth' => $eligibleDate])
        ->assertSessionHasNoErrors()->assertRedirect(route('profile.edit'));
    expect($user->refresh()->date_of_birth->toDateString())->toBe($eligibleDate)
        ->and($user->is_verified)->toBeFalse()
        ->and($user->phone_number)->toBeNull()
        ->and($user->location)->toBeNull();
})->with([
    'participant' => ['candidate', '2007-11-30', '2007-12-01'],
    'pendamping' => ['guardian', '2008-11-30', '2008-12-01'],
]);

test('ordinary settings cannot change or add a date of birth after KYC', function (?string $originalBirthDate) {
    $user = User::factory()->create(['date_of_birth' => $originalBirthDate, 'is_verified' => true]);
    $originalLocation = $user->location;

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page->where('profile.can_edit_date_of_birth', false));

    $this->patchJson(route('profile.update'), ['date_of_birth' => '2000-04-29', 'location' => 'Changed city'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('date_of_birth');
    expect($user->refresh()->date_of_birth?->toDateString())->toBe($originalBirthDate)
        ->and($user->location)->toBe($originalLocation)
        ->and($user->is_verified)->toBeTrue();
})->with(['existing DOB' => ['1996-05-17'], 'missing legacy DOB' => [null]]);

test('profile validation rejects malformed and excessive input', function (array $payload, array $fields) {
    $user = User::factory()->create()->refresh();
    $before = $user->getAttributes();

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patchJson(route('profile.update'), $payload)
        ->assertUnprocessable()->assertJsonValidationErrors($fields);
    expect($user->refresh()->getAttributes())->toBe($before);
})->with([
    'oversized name, location, and stored phone' => [
        ['name' => str_repeat('a', 41), 'location' => str_repeat('b', 41), 'phone_number' => '+'.str_repeat('8', 15)],
        ['name', 'location', 'phone_number'],
    ],
    'malformed fields' => [
        ['name' => ['name'], 'email' => 'not-an-address', 'location' => ' ', 'phone_number' => '0812-DIAL-NOW', 'date_of_birth' => '2007-02-29'],
        ['name', 'email', 'location', 'phone_number', 'date_of_birth'],
    ],
    'future birth date and short phone' => [
        ['date_of_birth' => '2099-01-01', 'phone_number' => '0123'],
        ['date_of_birth', 'phone_number'],
    ],
]);

test('profile updates reject owner ids and protected or unsupported account fields', function () {
    $user = User::factory()->create()->refresh();
    $other = User::factory()->create()->refresh();
    $before = $user->getAttributes();
    $otherBefore = $other->getAttributes();
    $protected = [
        'id' => $other->id,
        'user_id' => $other->id,
        'owner_id' => $other->id,
        'role' => 'admin',
        'role_id' => $other->role_id,
        'is_verified' => true,
        'is_blocked' => true,
        'email_verified_at' => null,
        'age' => 99,
        'gender' => 'unapproved-value',
        'marital_status' => 'unapproved-value',
    ];

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->patchJson(route('profile.update'), $protected + ['name' => 'Changed name'])
        ->assertUnprocessable()->assertJsonValidationErrors(array_keys($protected));
    expect($user->refresh()->getAttributes())->toBe($before)
        ->and($other->refresh()->getAttributes())->toBe($otherBefore);
});

test('an unrelated role retains basic settings without public onboarding fields', function () {
    $role = Role::query()->create(['name' => 'admin']);
    $user = User::factory()->create(['role_id' => $role->getKey()]);

    $this->actingAs($user)->withHeader('X-Account-Context', (string) $user->id)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('profile.required_fields', [])
            ->where('profile.can_edit_date_of_birth', false)
            ->where('progress', null));
    $this->patch(route('profile.update'), ['name' => 'New display name'])
        ->assertSessionHasNoErrors()->assertRedirect(route('profile.edit'));
    $this->patchJson(route('profile.update'), ['phone_number' => '081234567891', 'location' => 'Cimahi'])
        ->assertUnprocessable()->assertJsonValidationErrors(['phone_number', 'location']);
    expect($user->refresh()->name)->toBe('New display name');
});

test('profile settings receives authoritative role progress across partial and complete saves', function () {
    $owner = User::factory()->create([
        'role_id' => Role::query()->where('name', 'candidate')->sole()->getKey(),
        'date_of_birth' => '1996-05-17',
        'phone_number' => null,
        'location' => null,
    ]);

    $this->actingAs($owner)->withHeader('X-Account-Context', (string) $owner->id)
        ->get(route('profile.edit', ['from' => 'onboarding']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('progress.role', 'candidate')
            ->where('progress.emailConfirmed', true)
            ->where('progress.profileComplete', false)
            ->where('progress.privateCv', 'not_started'));

    $this->patch(route('profile.update'), ['phone_number' => '081234567890'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $this->actingAs($owner->refresh())->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('progress.profileComplete', false));

    $this->withHeader('X-Account-Context', (string) $owner->id)
        ->patch(route('profile.update'), ['location' => 'Bandung'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $this->actingAs($owner->refresh())->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('progress.profileComplete', true)
            ->where('progress.privateCv', 'not_started'));
});
