<?php

use App\Models\User;

/*
| Shared helpers for the moderator panel tests (required by each Admin test file).
*/

function makeModerator(array $attrs = []): User
{
    return User::factory()->moderator()->create($attrs);
}

function actingAsModerator(): User
{
    $user = makeModerator();
    test()->actingAs($user, 'admin');

    return $user;
}

function makeParticipant(array $attrs = []): User
{
    return User::factory()->participant()->create($attrs);
}
