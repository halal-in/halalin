<?php

namespace App\Http\Controllers;

use App\Support\RegistrationPolicies;
use Illuminate\Support\Str;
use Illuminate\View\View;

class RegistrationPolicyController extends Controller
{
    public function __invoke(string $document): View
    {
        abort_unless(config('registration.use_placeholders'), 404);
        $path = RegistrationPolicies::placeholderPath($document);
        abort_unless(is_readable($path), 404);

        return view('registration-policy', [
            'title' => RegistrationPolicies::DOCUMENTS[$document],
            'content' => Str::markdown(file_get_contents($path), [
                'html_input' => 'strip',
                'allow_unsafe_links' => false,
            ]),
        ]);
    }
}
