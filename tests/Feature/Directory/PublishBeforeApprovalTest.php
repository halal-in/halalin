<?php

use App\Models\CvPublication;
use App\Models\KycVerification;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config([
        'team_testing.synthetic_identity' => true,
        'team_testing.cv_publication' => true,
        'team_testing.discovery' => true,
    ]);
    $this->moderator = User::factory()->moderator()->create();
    $this->person = function (string $name, string $gender): User {
        $user = User::factory()->create([
            'name' => $name, 'gender' => $gender, 'date_of_birth' => '1997-08-03',
            'location' => 'Bandung', 'is_verified' => true,
        ]);
        $user->cvDraft()->create(['lock_version' => 1, 'answers' => [
            'maritalStatus' => 'Belum pernah menikah', 'about' => 'Catatan pribadi: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
            'readiness' => 'Siap berdiskusi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.', 'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
            'relocation' => 'Didiskusikan bersama', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
        ]]);

        return $user;
    };
    $this->review = fn (User $user, array $attributes): KycVerification => $user->kycVerifications()->create([
        'NIK' => 'TEST'.bin2hex(random_bytes(6)), 'ktp_url' => 'synthetic',
        'selfie_photo_url' => 'synthetic', ...$attributes,
    ]);
    $this->manual = fn (): array => [
        'status' => 'approved', 'verification_method' => 'manual',
        'reviewed_by' => $this->moderator->id, 'reviewed_at' => now(),
    ];
    $this->publish = fn (User $user) => $this->actingAs($user)->putJson(route('cv.publication'), [
        'action' => 'publish', 'state_token' => null, 'lock_version' => 1,
        'profile' => ['displayName' => $user->name, 'city' => 'Bandung'],
    ], ['X-CV-Editor-Owner' => (string) $user->id]);

    $this->viewer = ($this->person)('Umar', 'male');
    ($this->review)($this->viewer, ($this->manual)());
    ($this->publish)($this->viewer)->assertOk();
    $this->owner = ($this->person)('Salma', 'female');

    $this->ownerView = fn () => $this->actingAs($this->owner)->getJson(
        route('cv.visibility.edit'), ['X-CV-Editor-Owner' => (string) $this->owner->id],
    );
    $this->assertListed = function (bool $listed): void {
        $publication = CvPublication::where('user_id', $this->owner->id)->sole();
        $this->actingAs($this->viewer)->get(route('directory.show', $publication))
            ->assertStatus($listed ? 200 : 404);
        $this->get(route('pengajuan.create', $publication))->assertStatus($listed ? 200 : 404);
        $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page
            ->has('directory.candidates', $listed ? 1 : 0));
    };
});

test('a CV published while identity review is pending stays hidden until a moderator approves', function () {
    $review = ($this->review)($this->owner, ['status' => 'pending', 'verification_method' => 'manual']);
    ($this->publish)($this->owner)->assertOk()->assertJsonPath('status', 'published')
        ->assertJsonPath('listed', false)->assertJsonPath('identity', 'pending');
    ($this->assertListed)(false);

    $this->travel(1)->minutes();
    $review->update(($this->manual)());

    ($this->assertListed)(true);
    ($this->ownerView)()->assertJsonPath('listed', true)->assertJsonPath('identity', 'approved');
});

test('automatic approval lists an earlier publication without a reviewer', function () {
    ($this->publish)($this->owner)->assertOk()->assertJsonPath('identity', 'missing');
    ($this->assertListed)(false);

    $this->travel(1)->minutes();
    ($this->review)($this->owner, [
        'status' => 'approved', 'verification_method' => 'auto', 'reviewed_at' => now(),
    ]);

    ($this->assertListed)(true);
});

test('anything short of final approval keeps the publication hidden', function (array $attributes) {
    ($this->review)($this->owner, $attributes);
    ($this->publish)($this->owner)->assertOk()->assertJsonPath('listed', false);
    ($this->assertListed)(false);
})->with([
    'menunggu review manual' => [['status' => 'pending', 'verification_method' => 'manual']],
    'perlu unggah ulang' => [['status' => 'reupload', 'verification_method' => 'manual']],
    'ditolak otomatis' => [['status' => 'rejected', 'verification_method' => 'auto', 'reviewed_at' => '2026-01-01 00:00:00']],
    'approved tanpa jejak review' => [['status' => 'approved']],
]);

test('a saved draft that was never published stays hidden after approval', function () {
    ($this->review)($this->owner, ($this->manual)());

    $this->assertDatabaseMissing('cv_publications', ['user_id' => $this->owner->id]);
    $this->actingAs($this->viewer)->get(route('directory.index'))
        ->assertInertia(fn (Assert $page) => $page->has('directory.candidates', 0));
});
