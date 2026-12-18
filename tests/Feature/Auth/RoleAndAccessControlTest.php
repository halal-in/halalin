<?php

use App\Http\Middleware\EnsureUserHasRole;
use App\Models\ChatRoom;
use App\Models\Message;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\ZawjanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpException;

uses(RefreshDatabase::class);

beforeEach(fn () => Storage::fake('local'));

test('IT-AUTH-009: middleware EnsureUserHasRole meneruskan request bila peran user sesuai', function () {
    // Simulate a database with different IDs from a fresh installation.
    Role::where('name', 'candidate')->delete();
    Role::create(['name' => 'candidate']);
    $this->seed(ZawjanSeeder::class);

    expect(User::where('email', 'wali.zayd@halalin.test')->sole()->role->name)->toBe('guardian');

    $zayd = User::where('email', 'zayd@halalin.test')->firstOrFail();

    $request = Request::create('/pengajuan', 'GET');
    $request->setUserResolver(fn () => $zayd);

    $nextCalled = false;
    $next = function ($req) use (&$nextCalled) {
        $nextCalled = true;

        return new Response('OK', 200);
    };

    $response = (new EnsureUserHasRole)->handle($request, $next, 'candidate');

    expect($nextCalled)->toBeTrue()
        ->and($response->getStatusCode())->toBe(200);
});

test('IT-AUTH-010: middleware EnsureUserHasRole menolak user dengan peran tidak sesuai atau kosong', function () {
    $this->seed(ZawjanSeeder::class);

    $waliZayd = User::where('email', 'wali.zayd@halalin.test')->firstOrFail();

    $userTanpaRole = User::factory()->make([
        'email' => 'tanparole@halalin.test',
        'role_id' => null,
    ]);

    $next = fn ($req) => new Response('OK', 200);

    $requestA = Request::create('/pengajuan', 'GET');
    $requestA->setUserResolver(fn () => $waliZayd);

    expect(fn () => (new EnsureUserHasRole)->handle($requestA, $next, 'candidate'))
        ->toThrow(function (HttpException $e) {
            expect($e->getStatusCode())->toBe(403)
                ->and($e->getMessage())->toBe('Akses ditolak untuk peran akun Anda.');
        });

    $requestB = Request::create('/pengajuan', 'GET');
    $requestB->setUserResolver(fn () => $userTanpaRole);

    expect(fn () => (new EnsureUserHasRole)->handle($requestB, $next, 'candidate'))
        ->toThrow(function (HttpException $e) {
            expect($e->getStatusCode())->toBe(403)
                ->and($e->getMessage())->toBe('Akses ditolak untuk peran akun Anda.');
        });
});

test('IT-AUTH-011: endpoint kirim pesan tidak bisa dipanggil tanpa login', function () {
    $this->seed(ZawjanSeeder::class);

    $room = ChatRoom::whereHas('interest', fn ($query) => $query->where('current_stage', 3))->sole();
    $initialMessageCount = Message::where('room_id', $room->id)->count();

    $response = $this->withSession(['_token' => 'test-token'])
        ->post(route('chat.store', $room), [
            '_token' => 'test-token',
            'content' => 'Assalamualaikum',
        ]);

    $response->assertRedirect('/login');
    expect(Message::where('room_id', $room->id)->count())->toBe($initialMessageCount);
});

test('IT-AUTH-012: user tanpa role ditolak pada rute berbasis peran', function () {
    $userTanpaRole = User::factory()->make([
        'id' => 9999,
        'name' => 'Siti Rahma',
        'email' => 'siti@halalin.test',
        'role_id' => null,
    ]);

    $this->actingAs($userTanpaRole);

    $responseCandidate = $this->get('/pengajuan');
    $responseCandidate->assertStatus(403);

    $responseGuardian = $this->get('/guardian/portal');
    $responseGuardian->assertStatus(403);
});
