<?php

use App\Models\AuditLog;
use App\Models\Interest;
use App\Models\User;
use Database\Seeders\ModerationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

require_once __DIR__.'/helpers.php';

uses(RefreshDatabase::class);

beforeEach(fn () => Storage::fake('local'));

beforeEach(fn () => $this->withoutVite());

function seededDashboard()
{
    test()->seed(ModerationSeeder::class);
    test()->actingAs(User::where('email', 'sari@zawjan.id')->first(), 'admin');

    return test()->get(route('admin.dashboard'));
}

test('stat cards are counted from the database', function () {
    $newThisMonth = User::query()->count(); // before seeding: 0

    seededDashboard()->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/dashboard')
        ->has('stats', 4)
        ->where('stats.0.label', 'Pendaftar Baru')
        ->where('stats.0.value', (string) User::participants()->where('created_at', '>=', now()->subDays(30))->count())
        ->where('stats.1.label', 'KYC Pending')
        ->where('stats.1.value', '12')
        ->where('stats.2.label', 'Laporan')
        ->where('stats.2.value', '5')
        ->where('stats.2.pill', '2 Kritis')
        ->where('stats.3.label', "Ta'aruf Aktif")
        ->where('stats.3.value', (string) Interest::where('status', 'LANJUT')->where(fn ($q) => $q->whereNull('stage')->orWhere('stage', '!=', 'akad'))->count()));

    expect($newThisMonth)->toBe(0);
});

test('growth ranges count registrations per gender from users.created_at', function () {
    seededDashboard()->assertInertia(fn (Assert $page) => $page
        ->has('growth.ranges', 3)
        ->where('growth.ranges.0.key', '7d')
        ->has('growth.ranges.0.labels', 7)
        ->has('growth.ranges.0.ikhwan', 7)
        ->has('growth.ranges.1.labels', 6)
        ->where('growth.ranges.1.totals.ikhwan', User::participants()->where('gender', 'male')->where('created_at', '>=', now()->subDays(29)->startOfDay())->count())
        ->where('growth.ranges.1.totals.akhwat', User::participants()->where('gender', 'female')->where('created_at', '>=', now()->subDays(29)->startOfDay())->count()));
});

test('ta\'aruf stages and akad summary come from interests', function () {
    seededDashboard()->assertInertia(fn (Assert $page) => $page
        ->has('taarufStages', 4)
        ->where('taarufStages.0.pairs', Interest::where('stage', 'biodata')->count())
        ->where('taarufStages.2.pairs', Interest::where('stage', 'nadhor')->count())
        ->where('taarufSummary.akadThisMonth', 2));
});

test('recent activity is the latest audit log entries', function () {
    seededDashboard()->assertInertia(fn (Assert $page) => $page
        ->has('activities', 4)
        ->where('activities.0.actor', AuditLog::latest('created_at')->latest('id')->first()->actor->name));
});

test('quick queues list pending kyc and the most urgent open report', function () {
    seededDashboard()->assertInertia(fn (Assert $page) => $page
        ->has('kycRequests', 2)
        ->has('reportRequests', 1)
        ->where('reportRequests.0.priority', true));
});

test('an empty database renders zeros without errors', function () {
    actingAsModerator();

    $this->get(route('admin.dashboard'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('stats.0.value', '0')
        ->where('stats.1.value', '0')
        ->where('stats.2.value', '0')
        ->has('activities', 0)
        ->has('kycRequests', 0)
        ->has('reportRequests', 0)
        ->where('taarufSummary.akadThisMonth', 0));
});
