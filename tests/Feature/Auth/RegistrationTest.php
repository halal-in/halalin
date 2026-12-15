<?php

// use App\Models\Role;
// use Laravel\Fortify\Features;

// beforeEach(function () {
//     $this->skipUnlessFortifyHas(Features::registration());
// });

// test('registration screen can be rendered', function () {
//     $response = $this->get(route('register'));

//     $response->assertOk();
// });

// test('new users can register', function () {
//     $this->withoutExceptionHandling();

//     $role = Role::firstOrCreate(['id' => 2], ['name' => 'candidate']);

//     $response = $this->post(route('register.store'), [
//         'role_id' => $role->id,
//         'name' => 'Test User',
//         'email' => 'abc@example.com',
//         'password' => 'Password123!',
//         'password_confirmation' => 'Password123!',
//         'phone_number' => '081234567890',
//         'age' => '25',
//         'location' => 'Bandung',
//         'gender' => 'male',
//         'occupation' => 'Software Engineer',
//     ]);

//     $response->assertSessionHasNoErrors();
//     $this->assertAuthenticated();
//     $response->assertRedirect(route('dashboard', absolute: false));
// });