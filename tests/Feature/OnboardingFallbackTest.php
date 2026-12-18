<?php

use App\Models\User;
use Database\Seeders\OnboardingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
    $this->seed(OnboardingSeeder::class);
});

test('empty pages tell each account its next onboarding step', function (string $slug, string $step) {
    $this->actingAs(User::where('email', "{$slug}@onboarding.test")->sole());

    foreach (['/pengajuan' => 'pengajuan/index', '/taaruf' => 'taaruf/status', '/chat' => 'chat/page'] as $url => $component) {
        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component($component)
            ->where('onboarding.step', $step));
    }
})->with([
    ['profil', 'profile'],
    ['kyc', 'kyc'],
    ['menunggu', 'kyc_pending'],
    ['draf', 'cv'],
]);

test('a guardian is only asked to finish the profile', function () {
    $this->actingAs(User::where('email', 'wali.baru@onboarding.test')->sole())
        ->get('/pengajuan')->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('onboarding.step', 'profile'));
});

test('the profile page reports whether a private photo is stored', function () {
    foreach (['draf' => true, 'kyc' => false] as $slug => $hasPhoto) {
        $this->actingAs(User::where('email', "{$slug}@onboarding.test")->sole())
            ->get('/settings/profile')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('hasPhoto', $hasPhoto));
    }
});
