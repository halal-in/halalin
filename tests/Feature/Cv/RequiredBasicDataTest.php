<?php

use App\Actions\Directory\PresentCandidate;
use App\Models\CvPublication;
use App\Models\User;

beforeEach(function () {
    config(['team_testing.synthetic_identity' => true, 'team_testing.cv_publication' => true]);
    $this->owner = User::factory()->create(['name' => 'Peserta', 'location' => 'Bandung', 'date_of_birth' => '1999-05-04']);
    $this->actingAs($this->owner)->withHeader('X-CV-Editor-Owner', (string) $this->owner->id);
    $this->answers = [
        'maritalStatus' => 'Belum pernah menikah', 'education' => 'Sarjana', 'occupation' => 'Arsitek profesional',
        'about' => 'Perkenalan: saya ingin mengenal pasangan lewat komunikasi yang hangat dan terbuka.', 'readiness' => 'Siap, karena saya siap membangun rumah tangga yang sehat dan bertanggung jawab.', 'criteria' => 'Saling menghormati: pasangan yang beriman, setia, dan menghargai keluarga besar.',
        'relocation' => 'Didiskusikan bersama',
    ];
    $this->publish = function (array $answers, ?string $state = null) {
        $this->owner->cvDraft()->updateOrCreate([], ['lock_version' => 1, 'answers' => $answers]);

        return $this->putJson(route('cv.publication'), [
            'action' => 'publish', 'state_token' => $state, 'lock_version' => 1,
            'profile' => ['displayName' => 'Peserta', 'city' => 'Bandung'],
        ]);
    };
});

test('education and occupation are required to publish', function (string $missing) {
    ($this->publish)(array_diff_key($this->answers, [$missing => null]))
        ->assertUnprocessable()->assertJsonValidationErrors('answers.'.$missing);
})->with(['education', 'occupation']);

test('choosing Lainnya requires its text and shows that text on the catalog card', function () {
    $answers = [...$this->answers, 'education' => 'Lainnya'];
    ($this->publish)($answers)->assertUnprocessable()->assertJsonValidationErrors('answers.educationOther');
    ($this->publish)([...$answers, 'educationOther' => 'Pondok pesantren'])->assertOk();

    $publication = CvPublication::sole();
    $maximums = ['displayName' => 'catalog', 'education' => 'catalog'];
    $card = app(PresentCandidate::class)->execute($publication, $maximums, 'Peserta');
    expect($card['education'])->toBe('Pondok pesantren')
        ->and($publication->snapshot['answers']['education'])->toBe('Lainnya');
});

test('contact details typed as education never reach the card', function () {
    ($this->publish)([...$this->answers, 'education' => 'Lainnya', 'educationOther' => 'WA 081234567890'])->assertOk();

    $maximums = ['displayName' => 'catalog', 'education' => 'catalog'];
    $card = app(PresentCandidate::class)->execute(CvPublication::sole(), $maximums, 'Peserta');
    expect($card['education'])->toBe('Lainnya');
});

test('leftover free text is dropped when another education is published', function () {
    ($this->publish)([...$this->answers, 'educationOther' => 'Sisa isian'])->assertOk();

    expect(CvPublication::sole()->snapshot['answers'])->not->toHaveKey('educationOther');
});

test('the draft accepts the follow-up input but still rejects long text', function () {
    $save = fn (string $text) => $this->putJson(route('cv.update'), [
        'answers' => ['education' => 'Lainnya', 'educationOther' => $text], 'lock_version' => 0,
    ]);

    $save(str_repeat('a', 61))->assertUnprocessable()->assertJsonValidationErrors('answers.educationOther');
    $save('Pondok pesantren tahfidz')->assertNoContent();
});

test('required basic data can still be hidden by its owner', function () {
    $view = $this->getJson(route('cv.visibility.edit'))->assertOk()
        ->assertJsonPath('fields.education.required', true)
        ->assertJsonPath('fields.education.hideable', true)
        ->assertJsonPath('fields.maritalStatus.hideable', false);

    $saved = $this->putJson(route('cv.visibility.update'), [
        'state_token' => $view->json('state_token'),
        'preferences' => ['education' => 'owner_only', 'occupation' => 'owner_only'],
    ])->assertOk();
    ($this->publish)($this->answers, $saved->json('state_token'))->assertOk();

    expect(CvPublication::sole()->snapshot['authorized_visibility'])
        ->toMatchArray(['education' => 'owner_only', 'occupation' => 'owner_only']);
});
