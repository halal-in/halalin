<?php

use App\Models\CvPublication;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config([
        'team_testing.synthetic_identity' => true,
        'team_testing.cv_publication' => true,
        'team_testing.discovery' => true,
    ]);
    $moderator = User::factory()->moderator()->create();
    $this->publishCandidate = function (string $name, string $gender) use ($moderator) {
        $user = User::factory()->create([
            'name' => $name, 'date_of_birth' => '1997-08-03', 'location' => 'Bandung',
        ]);
        $user->kycVerifications()->create([
            'NIK' => 'TEST'.bin2hex(random_bytes(6)), 'test_gender' => $gender,
            'ktp_url' => 'synthetic', 'selfie_photo_url' => 'synthetic',
            'status' => 'approved', 'reviewed_by' => $moderator->id, 'reviewed_at' => now(),
        ]);
        $user->cvDraft()->create(['lock_version' => 1, 'answers' => [
            'maritalStatus' => 'Belum pernah menikah', 'about' => 'Catatan pribadi: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.',
            'readiness' => 'Siap berdiskusi, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.', 'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
            'relocation' => 'Didiskusikan bersama', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
        ]]);
        $this->actingAs($user)->putJson(route('cv.publication'), [
            'action' => 'publish', 'state_token' => null, 'lock_version' => 1,
            'profile' => ['displayName' => $name, 'city' => 'Bandung'],
        ], ['X-CV-Editor-Owner' => (string) $user->id])->assertOk();

        return $user;
    };
    $this->viewer = ($this->publishCandidate)('Umar', 'male');
    $this->target = ($this->publishCandidate)('Salma', 'female');
    $this->cv = CvPublication::where('user_id', $this->target->id)->sole();
    $this->actingAs($this->viewer);
});

test('catalog, search and direct reads use opposite-sex published snapshots only', function () {
    $same = ($this->publishCandidate)('Zayd', 'male');
    $sameCv = CvPublication::where('user_id', $same->id)->sole();
    $this->target->update(['name' => 'Nama baru']);
    $card = ['id' => $this->cv->id, 'displayName' => 'Salma', 'city' => 'Bandung', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional'];

    $this->actingAs($this->viewer)->get(route('directory.index', ['q' => 'arsitek', 'education' => 'Sarjana']))
        ->assertOk()->assertInertia(fn (Assert $page) => $page->where('directory.candidates', [$card]))
        ->assertDontSee('Catatan pribadi: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.')->assertDontSee('Nama baru');
    $this->get(route('directory.show', $this->cv))->assertOk()->assertInertia(fn (Assert $page) => $page->where('candidate', $card));
    $this->get(route('directory.show', $sameCv))->assertNotFound();
});

test('privacy tightening stops search matches and withdrawal removes direct and list access', function () {
    $headers = ['X-CV-Editor-Owner' => (string) $this->target->id];
    $state = $this->actingAs($this->target)->putJson(route('cv.visibility.update'), [
        'state_token' => $this->cv->stateToken(), 'preferences' => ['occupation' => 'owner_only'],
    ], $headers)->assertOk()->json('state_token');
    $this->actingAs($this->viewer)->get(route('directory.index', ['q' => 'arsitek']))
        ->assertInertia(fn (Assert $page) => $page->where('directory.candidates', []));
    $this->get(route('directory.show', $this->cv))->assertOk()->assertDontSee('Arsitek profesional');
    $this->actingAs($this->target)->putJson(route('cv.publication'), [
        'action' => 'withdraw', 'state_token' => $state,
    ], $headers)->assertOk();
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page->where('directory', ['state' => 'setup']));
    $this->actingAs($this->viewer)->get(route('directory.show', $this->cv))->assertNotFound();
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page->where('directory.candidates', []));
});

test('latest identity review supersedes prior approval for both sides', function () {
    $this->target->kycVerifications()->create([
        'NIK' => 'TEST123456789012', 'test_gender' => 'female', 'status' => 'pending',
        'ktp_url' => 'synthetic', 'selfie_photo_url' => 'synthetic',
    ]);
    $this->get(route('directory.show', $this->cv))->assertNotFound();
    $this->actingAs($this->target)->get(route('directory.show', CvPublication::where('user_id', $this->viewer->id)->sole()))->assertNotFound();
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page->where('directory', ['state' => 'setup']));
});

test('test registration and publication alone cannot enable discovery', function () {
    config(['team_testing.discovery' => false, 'registration.use_placeholders' => true]);
    $this->get(route('directory.index'))->assertInertia(fn (Assert $page) => $page->where('directory.state', 'unavailable'));
    $this->get(route('directory.show', $this->cv))->assertNotFound();
});

test('a catalog-eligible candidate lands on discovery after login', function () {
    auth()->logout();
    $this->post(route('login.store'), ['email' => $this->viewer->email, 'password' => 'password'])
        ->assertRedirect(route('directory.index'));
});
