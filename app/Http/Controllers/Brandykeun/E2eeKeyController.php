<?php

namespace App\Http\Controllers\Brandykeun;

use App\Http\Controllers\Controller;
use App\Models\ChatRoom;
use App\Models\ChatRoomKey;
use App\Models\Interest;
use App\Models\UserE2eeKey;
use App\Services\Brandykeun\ActivePendampingResolver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use stdClass;

class E2eeKeyController extends Controller
{
    public function __construct(
        private readonly ActivePendampingResolver $pendampingResolver,
    ) {}

    /**
     * Return the authenticated user's public key and, when requested,
     * public keys for peers who share an active chat room with the user.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_ids' => ['nullable', 'array'],
            'user_ids.*' => ['integer', 'min:1'],
        ]);

        $user = $request->user();
        $myKey = UserE2eeKey::query()
            ->where('user_id', $user->id)
            ->first();

        $requestedIds = collect($validated['user_ids'] ?? [])
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();

        $peerKeys = [];

        if ($requestedIds->isNotEmpty()) {
            $wardIds = $this->pendampingResolver->wardUserIdsFor($user->id);
            $actorIds = array_values(array_unique(array_merge([$user->id], $wardIds)));

            $rooms = ChatRoom::with('interest')
                ->where('status', '!=', 'blocked')
                ->whereHas('interest', function ($query) use ($actorIds) {
                    $query->where('status', '!=', Interest::STATUS_BERHENTI)
                        ->where(function ($sub) use ($actorIds) {
                            $sub->whereIn('sender_id', $actorIds)
                                ->orWhereIn('receiver_id', $actorIds);
                        });
                })
                ->get();

            $allowedMemberIds = [];
            foreach ($rooms as $room) {
                $members = $this->pendampingResolver->authorizedRoomMemberIds($room);
                if (in_array($user->id, $members, true)) {
                    $allowedMemberIds = array_merge($allowedMemberIds, $members);
                }
            }
            $allowedMemberIds = array_values(array_unique($allowedMemberIds));

            $targetIds = $requestedIds
                ->filter(fn (int $id) => in_array($id, $allowedMemberIds, true))
                ->values()
                ->all();

            if ($targetIds !== []) {
                $peerKeys = UserE2eeKey::query()
                    ->whereIn('user_id', $targetIds)
                    ->get()
                    ->mapWithKeys(fn (UserE2eeKey $record) => [
                        $record->user_id => [
                            'user_id' => $record->user_id,
                            'public_key_jwk' => $record->public_key_jwk,
                            'key_fingerprint' => $record->key_fingerprint,
                            'rotated_at' => $record->rotated_at?->toIso8601String(),
                        ],
                    ])
                    ->all();
            }
        }

        return response()->json([
            'myKey' => $myKey ? [
                'user_id' => $myKey->user_id,
                'public_key_jwk' => $myKey->public_key_jwk,
                'key_fingerprint' => $myKey->key_fingerprint,
                'rotated_at' => $myKey->rotated_at?->toIso8601String(),
            ] : null,
            'keys' => $peerKeys === [] ? new stdClass : $peerKeys,
        ]);
    }

    /**
     * Store or rotate the authenticated user's public RSA-OAEP JWK key.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'public_key_jwk' => ['required', 'array'],
            'key_fingerprint' => ['required', 'string', 'size:64'],
        ]);

        $userId = (int) $request->user()->id;
        $existing = UserE2eeKey::query()->where('user_id', $userId)->first();
        $isRotation = $existing !== null && $existing->key_fingerprint !== $validated['key_fingerprint'];

        $record = UserE2eeKey::updateOrCreate(
            ['user_id' => $userId],
            [
                'public_key_jwk' => $validated['public_key_jwk'],
                'key_fingerprint' => $validated['key_fingerprint'],
                'rotated_at' => $isRotation ? now() : $existing?->rotated_at,
            ],
        );

        return response()->json([
            'key' => [
                'user_id' => $record->user_id,
                'public_key_jwk' => $record->public_key_jwk,
                'key_fingerprint' => $record->key_fingerprint,
                'rotated_at' => $record->rotated_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Return room key envelopes for the current user and public keys of authorized room members.
     */
    public function showRoomKeys(Request $request, ChatRoom $room): JsonResponse
    {
        Gate::authorize('view', $room);

        $memberIds = $this->pendampingResolver->authorizedRoomMemberIds($room);

        $myKeys = ChatRoomKey::query()
            ->where('room_id', $room->id)
            ->where('user_id', $request->user()->id)
            ->whereNull('revoked_at')
            ->orderBy('key_version')
            ->get([
                'id',
                'room_id',
                'user_id',
                'key_version',
                'encrypted_room_key',
                'authorized_from',
            ]);

        $memberPublicKeys = UserE2eeKey::query()
            ->whereIn('user_id', $memberIds)
            ->get()
            ->mapWithKeys(fn (UserE2eeKey $key) => [
                $key->user_id => $key->public_key_jwk,
            ])
            ->all();

        $latestKeyVersion = (int) (ChatRoomKey::query()
            ->where('room_id', $room->id)
            ->max('key_version') ?? 0);

        return response()->json([
            'myKeys' => $myKeys,
            'memberIds' => $memberIds,
            'memberPublicKeys' => $memberPublicKeys === [] ? new stdClass : $memberPublicKeys,
            'latestKeyVersion' => $latestKeyVersion,
        ]);
    }

    /**
     * Store wrapped AES-GCM room keys for authorized members of the room.
     */
    public function storeRoomKeys(Request $request, ChatRoom $room): JsonResponse
    {
        Gate::authorize('view', $room);

        $validated = $request->validate([
            'key_version' => ['required', 'integer', 'min:1'],
            'keys' => ['required', 'array', 'min:1'],
            'keys.*.user_id' => ['required', 'integer'],
            'keys.*.encrypted_room_key' => ['required', 'string', 'max:4096'],
        ]);

        $authorizedMemberIds = $this->pendampingResolver->authorizedRoomMemberIds($room);

        foreach ($validated['keys'] as $index => $entry) {
            if (! in_array((int) $entry['user_id'], $authorizedMemberIds, true)) {
                throw ValidationException::withMessages([
                    "keys.{$index}.user_id" => ['Pengguna tidak termasuk anggota resmi ruang taaruf ini.'],
                ]);
            }
        }

        $now = now();
        $keyVersion = (int) $validated['key_version'];

        foreach ($validated['keys'] as $entry) {
            ChatRoomKey::updateOrCreate(
                [
                    'room_id' => $room->id,
                    'user_id' => (int) $entry['user_id'],
                    'key_version' => $keyVersion,
                ],
                [
                    'encrypted_room_key' => $entry['encrypted_room_key'],
                    'authorized_from' => $now,
                    'revoked_at' => null,
                ],
            );
        }

        return response()->json([
            'status' => 'ok',
            'keyVersion' => $keyVersion,
            'storedCount' => count($validated['keys']),
        ]);
    }
}
