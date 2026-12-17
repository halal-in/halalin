<?php

use App\Actions\Taaruf\PresentInterestCard;
use App\Models\ChatRoom;
use App\Models\Guardian;
use App\Models\Interest;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    config(['inertia.ssr.enabled' => false]);
    $this->freezeSecond();

    $this->sender = User::factory()->candidate()->male()->create([
        'name' => 'Rizky Maulana',
        'email' => 'rahasia.rizky@zawjan.test',
        'phone_number' => '081390000001',
    ]);
    $this->receiver = User::factory()->candidate()->female()->create([
        'name' => 'Nabila Sari, S.Ds.',
        'email' => 'rahasia.nabila@zawjan.test',
        'phone_number' => '081390000002',
        'age' => '24',
        'occupation' => 'UI/UX Designer',
        'location' => 'Bandung',
    ]);
    $this->guardian = User::factory()->guardian()->create([
        'name' => 'Bpk. Mansyur (Wali Nabila Sari)',
        'email' => 'rahasia.wali@zawjan.test',
        'phone_number' => '081390000003',
    ]);
    Guardian::create(['user_id' => $this->guardian->id, 'ward_user_id' => $this->receiver->id]);

    $this->interest = Interest::create([
        'sender_id' => $this->sender->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'message' => 'Bismillah.',
        'response_expires_at' => now()->addDays(3),
    ]);

    $this->present = fn (User $viewer) => app(PresentInterestCard::class)
        ->execute(Interest::findOrFail($this->interest->id), $viewer);
});

test('counterpart private data never reaches the props', function (string $viewer, string $counterpart, string $page, string $status) {
    $this->interest->update(['status' => $status]);

    $url = $page === 'show' ? route('pengajuan.show', $this->interest) : route("pengajuan.{$page}");
    $response = $this->actingAs($this->{$viewer})->get($url)->assertOk();
    $props = json_encode($response->inertiaProps(), JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

    foreach ([$this->{$counterpart}, $this->guardian] as $person) {
        expect($props)
            ->not->toContain($person->email)
            ->not->toContain($person->phone_number)
            ->not->toContain($person->name);
    }

    expect($props)->not->toContain(strtok($this->{$counterpart}->name, ','));
})->with([
    ['sender', 'receiver'],
    ['receiver', 'sender'],
])->with(['index', 'show'])->with(['JEDA', 'LANJUT', 'BERHENTI']);

test('the card exposes exactly the agreed fields', function () {
    expect(($this->present)($this->sender))->toBe([
        'id' => $this->interest->id,
        'viewerRole' => 'sender',
        'counterpart' => [
            'displayName' => 'Ukh N.S.',
            'age' => 24,
            'occupation' => 'UI/UX Designer',
            'location' => 'Bandung',
            'guardianName' => 'Bpk. Mansyur',
        ],
        'message' => 'Bismillah.',
        'status' => 'JEDA',
        'currentStage' => 1,
        'receiverApproved' => false,
        'endType' => null,
        'endReason' => null,
        'daysLeft' => 3,
        'isLocked' => false,
        'createdAt' => now()->toIso8601String(),
    ]);
});

test('names are masked', function (string $name, ?string $gender, string $expected) {
    $this->receiver->update(['name' => $name, 'gender' => $gender]);

    expect(($this->present)($this->sender)['counterpart']['displayName'])->toBe($expected);
})->with([
    ['Nabila Sari, S.Ds.', 'female', 'Ukh N.S.'],
    ['Ukh Khadijah', 'female', 'Ukh K.'],
    ['Akh Zayd', 'male', 'Akh Z.'],
    ['Budi', null, 'Calon B.'],
    ['Akh', 'male', 'Akh'],
]);

test('a candidate without guardian or profile details is presented safely', function () {
    $this->sender->update(['occupation' => null, 'gender' => null]);

    expect(($this->present)($this->receiver)['counterpart'])
        ->toMatchArray(['displayName' => 'Calon R.M.', 'occupation' => null, 'guardianName' => null]);
});

test('an ended interest without end_type is presented as terminated without touching the database', function () {
    $this->interest->update(['status' => Interest::STATUS_BERHENTI, 'end_reason' => 'Musyawarah keluarga.']);

    $this->actingAs($this->sender)->get(route('pengajuan.show', $this->interest))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('mode', 'ended')
            ->where('interest.endType', 'terminated')
            ->where('interest.endReason', 'Musyawarah keluarga.')
            ->where('interest.daysLeft', null));

    $this->assertDatabaseHas('interests', [
        'id' => $this->interest->id,
        'end_type' => null,
        'ended_by' => null,
        'ended_at' => null,
    ]);
});

test('opening an overdue interest ends it as expired', function () {
    $this->interest->update(['response_expires_at' => now()->subSecond()]);

    $this->actingAs($this->receiver)->get(route('pengajuan.show', $this->interest))
        ->assertInertia(fn ($page) => $page->where('mode', 'ended')->where('interest.endType', 'expired'));

    expect($this->interest->refresh()->end_type)->toBe(Interest::END_EXPIRED);
});

test('days left is rounded up', function () {
    $this->interest->update(['response_expires_at' => now()->addDay()->addMinute()]);

    expect(($this->present)($this->receiver)['daysLeft'])->toBe(2);
});

test('the card is locked by another active process only', function () {
    $other = User::factory()->candidate()->female()->create();
    expect(($this->present)($this->receiver)['isLocked'])->toBeFalse();

    Interest::create([
        'sender_id' => $other->id,
        'receiver_id' => $this->receiver->id,
        'status' => Interest::STATUS_JEDA,
        'current_stage' => 1,
        'receiver_approved_at' => now(),
    ]);

    expect(($this->present)($this->receiver)['isLocked'])->toBeTrue();
});

test('index exposes the tab, lock, and guardian state', function (string $viewer, string $query, array $expected) {
    $this->actingAs($this->{$viewer})->get(route('pengajuan.index').$query)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('pengajuan/index')
            ->where('tab', $expected['tab'])
            ->where('hasActiveProcess', $expected['active'])
            ->where('hasGuardian', $expected['guardian'])
            ->has('incoming', $viewer === 'receiver' ? 1 : 0)
            ->has('sent', $viewer === 'sender' ? 1 : 0));
})->with([
    ['sender', '?tab=terkirim', ['tab' => 'terkirim', 'active' => true, 'guardian' => false]],
    ['receiver', '', ['tab' => 'masuk', 'active' => false, 'guardian' => true]],
    ['receiver', '?tab=ngawur', ['tab' => 'masuk', 'active' => false, 'guardian' => true]],
    ['receiver', '?tab[]=terkirim', ['tab' => 'masuk', 'active' => false, 'guardian' => true]],
]);

test('the sender index carries the masked sent card', function (string $status) {
    $this->interest->update(['status' => $status]);

    $this->actingAs($this->sender)->get(route('pengajuan.index', ['tab' => 'terkirim']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('sent', 1)
            ->where('sent.0.id', $this->interest->id)
            ->where('sent.0.counterpart.displayName', 'Ukh N.S.'));
})->with(['JEDA', 'LANJUT']);

test('the receiver index carries the masked incoming card', function (string $status) {
    $this->interest->update(['status' => $status]);

    $this->actingAs($this->receiver)->get(route('pengajuan.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('incoming', 1)
            ->where('incoming.0.id', $this->interest->id)
            ->where('incoming.0.counterpart.displayName', 'Akh R.M.'));
})->with(['JEDA', 'LANJUT']);

test('the card tells which side the viewer is on', function () {
    expect(($this->present)($this->sender)['viewerRole'])->toBe('sender')
        ->and(($this->present)($this->receiver)['viewerRole'])->toBe('receiver');
});

test('counterpart can be used on its own and stays masked', function () {
    $candidate = User::findOrFail($this->receiver->id);
    $counterpart = app(PresentInterestCard::class)->counterpart($candidate);

    expect($counterpart)->toBe([
        'displayName' => 'Ukh N.S.',
        'age' => 24,
        'occupation' => 'UI/UX Designer',
        'location' => 'Bandung',
        'guardianName' => 'Bpk. Mansyur',
    ])->and(($this->present)($this->sender)['counterpart'])->toBe($counterpart);

    $json = json_encode($counterpart, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);

    foreach ([$this->receiver, $this->guardian] as $person) {
        expect($json)
            ->not->toContain($person->email)
            ->not->toContain($person->phone_number)
            ->not->toContain($person->name);
    }

    expect($json)->not->toContain('Nabila Sari');
});

describe('lastMessage', function () {
    beforeEach(function () {
        $this->addMessage = function (Interest $interest, User $sender, string $role, string $content, int $minutesAgo) {
            $room = ChatRoom::firstOrCreate(['interest_id' => $interest->id], ['status' => 'blocked']);
            $message = new Message([
                'room_id' => $room->id,
                'sender_id' => $sender->id,
                'sender_role' => $role,
                'content' => $content,
            ]);
            $message->forceFill(['created_at' => now()->subMinutes($minutesAgo)])->save();
        };

        $this->propsFor = fn (User $viewer) => $this->actingAs($viewer)
            ->get(route('pengajuan.show', $this->interest))
            ->assertOk()
            ->inertiaProps();
    });

    test('is the latest candidate message seen from each side', function () {
        // Pesan terbaru disimpan lebih dulu: urutan mengikuti waktu, bukan id.
        ($this->addMessage)($this->interest, $this->receiver, 'candidate', 'Pesan terakhir.', 10);
        ($this->addMessage)($this->interest, $this->sender, 'candidate', 'Pesan awal.', 20);
        ($this->addMessage)($this->interest, $this->guardian, 'guardian', 'Arahan wali.', 5);
        ($this->addMessage)($this->interest, $this->guardian, 'system', 'Pesan sistem.', 1);
        $this->interest->update(['status' => Interest::STATUS_BERHENTI]);

        $sentAt = now()->subMinutes(10)->toIso8601String();

        expect(($this->propsFor)($this->sender)['lastMessage'])->toBe([
            'fromMe' => false,
            'senderName' => 'Ukh N.S.',
            'content' => 'Pesan terakhir.',
            'sentAt' => $sentAt,
        ])->and(($this->propsFor)($this->receiver)['lastMessage'])->toBe([
            'fromMe' => true,
            'senderName' => 'Anda',
            'content' => 'Pesan terakhir.',
            'sentAt' => $sentAt,
        ]);
    });

    test('messages sent in the same second are ordered by id', function () {
        ($this->addMessage)($this->interest, $this->receiver, 'candidate', 'Pertama.', 10);
        ($this->addMessage)($this->interest, $this->sender, 'candidate', 'Kedua.', 10);
        $this->interest->update(['status' => Interest::STATUS_BERHENTI]);

        expect(($this->propsFor)($this->receiver)['lastMessage'])
            ->toMatchArray(['content' => 'Kedua.', 'senderName' => 'Akh R.M.']);
    });

    test('is null outside the ended mode', function (array $attributes) {
        ($this->addMessage)($this->interest, $this->receiver, 'candidate', 'Pesan.', 10);
        $this->interest->update($attributes);

        foreach ([$this->sender, $this->receiver] as $viewer) {
            expect(($this->propsFor)($viewer))->toHaveKey('lastMessage', null);
        }
    })->with([
        'menunggu' => [[]],
        'lanjut' => [['status' => 'LANJUT', 'current_stage' => 3]],
    ]);

    test('is null without a candidate message in this room', function (string $case) {
        $this->interest->update(['status' => Interest::STATUS_BERHENTI]);

        match ($case) {
            'tanpa room' => null,
            'room kosong' => ChatRoom::create(['interest_id' => $this->interest->id, 'status' => 'blocked']),
            'hanya wali' => ($this->addMessage)($this->interest, $this->guardian, 'guardian', 'Arahan wali.', 5),
            'room lain' => ($this->addMessage)(
                Interest::create([
                    'sender_id' => $this->sender->id,
                    'receiver_id' => $this->receiver->id,
                    'status' => Interest::STATUS_BERHENTI,
                ]),
                $this->sender, 'candidate', 'Pesan proses lain.', 5,
            ),
        };

        expect(($this->propsFor)($this->sender))->toHaveKey('lastMessage', null);
    })->with(['tanpa room', 'room kosong', 'hanya wali', 'room lain']);

    test('never exposes the counterpart identity', function (string $viewer, string $counterpart) {
        ($this->addMessage)($this->interest, $this->{$counterpart}, 'candidate', 'Pesan terakhir.', 10);
        $this->interest->update(['status' => Interest::STATUS_BERHENTI]);

        $props = ($this->propsFor)($this->{$viewer});
        $json = json_encode($props, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        $person = $this->{$counterpart};

        expect($props['lastMessage']['fromMe'])->toBeFalse()
            ->and($json)
            ->not->toContain($person->email)
            ->not->toContain($person->phone_number)
            ->not->toContain(strtok($person->name, ','));
    })->with([['sender', 'receiver'], ['receiver', 'sender']]);
});
