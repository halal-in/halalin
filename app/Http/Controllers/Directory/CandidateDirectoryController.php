<?php

namespace App\Http\Controllers\Directory;

use App\Actions\Directory\VisibleCandidates;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Http\Controllers\Controller;
use App\Http\Responses\PrivateInertiaPage;
use App\Models\User;
use App\Support\AccountProgress;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use JsonException;
use Symfony\Component\HttpFoundation\Response;

final class CandidateDirectoryController extends Controller
{
    public function index(Request $request, VisibleCandidates $candidates): Response
    {
        $viewer = $request->user();
        abort_unless($viewer instanceof User, 403);
        $fields = CvPublicationContentValidator::fields();
        $options = $fields['education']['kind'] === 'select' ? $fields['education']['options'] : [];
        $maritalOptions = $fields['maritalStatus']['kind'] === 'select' ? $fields['maritalStatus']['options'] : [];

        $normalizeMulti = static function (mixed $raw): ?array {
            return match (true) {
                $raw === null || $raw === '' => [],
                is_string($raw) => [$raw],
                is_array($raw) => array_values(array_filter(
                    $raw,
                    static fn (mixed $item): bool => $item !== null && $item !== '',
                )),
                default => null,
            };
        };

        $educationList = $normalizeMulti($request->query('education'));
        $maritalList = $normalizeMulti($request->query('maritalStatus'));
        abort_if($educationList === null || $maritalList === null, 422, 'Pencarian atau filter direktori tidak valid.');

        $input = Validator::make([
            'q' => $request->query('q'),
            'education' => $educationList,
            'maritalStatus' => $maritalList,
            'cursor' => $request->query('cursor'),
        ], [
            'q' => ['nullable', 'string', 'encoding:UTF-8', 'max:80'],
            'education' => ['array', 'max:20'],
            'education.*' => ['string', Rule::in($options)],
            'maritalStatus' => ['array', 'max:20'],
            'maritalStatus.*' => ['string', Rule::in($maritalOptions)],
            'cursor' => ['nullable', 'string', 'max:1024'],
        ]);
        abort_if($input->fails(), 422, 'Pencarian atau filter direktori tidak valid.');

        $validated = $input->validated();
        $keyword = trim($validated['q'] ?? '');
        $educations = array_values(array_unique($validated['education'] ?? []));
        sort($educations);
        $maritalStatuses = array_values(array_unique($validated['maritalStatus'] ?? []));
        sort($maritalStatuses);
        $cursor = $validated['cursor'] ?? null;
        $context = hash('sha256', json_encode([$viewer->id, $keyword, $educations, $maritalStatuses], JSON_THROW_ON_ERROR));
        $after = null;
        if ($cursor !== null) {
            try {
                $payload = json_decode(Crypt::decryptString($cursor), true, flags: JSON_THROW_ON_ERROR);
            } catch (DecryptException|JsonException) {
                abort(422, 'Halaman direktori tidak valid.');
            }
            $after = $payload['after'] ?? null;
            abort_unless(($payload['context'] ?? null) === $context
                && is_string($after['publishedAt'] ?? null) && is_int($after['id'] ?? null), 422);
        }

        $result = $candidates->execute($viewer, $keyword, $educations, $after, $maritalStatuses);
        if ($result['state'] === 'available') {
            $result['next'] = $result['next'] === null ? null : Crypt::encryptString(json_encode([
                'context' => $context,
                'after' => $result['next'],
            ], JSON_THROW_ON_ERROR));
            $result['filters'] = ['q' => $keyword, 'education' => $educations, 'maritalStatus' => $maritalStatuses];
            $result['educationOptions'] = $options;
            $result['maritalStatusOptions'] = $maritalOptions;
            $result['isFirstPage'] = $after === null;
        }

        // A separate prop keeps the directory result itself unchanged.
        $extra = $result['state'] === 'setup'
            ? ['onboarding' => Inertia::always(AccountProgress::onboardingPrompt($viewer))]
            : [];

        return $this->render($request, $viewer, 'directory/index', 'directory', $result, $extra);
    }

    public function show(Request $request, VisibleCandidates $candidates, string $publication): Response
    {
        $viewer = $request->user();
        abort_unless($viewer instanceof User, 403);

        $result = $candidates->show($viewer, $publication);
        abort_if($result === null, 404);
        if ($result['state'] === 'locked') {
            return to_route('directory.index')->header('Cache-Control', 'private, no-store');
        }

        return $this->render($request, $viewer, 'directory/show', 'candidate', $result['candidate']);
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $extra
     */
    private function render(Request $request, User $viewer, string $page, string $prop, array $data, array $extra = []): Response
    {
        return PrivateInertiaPage::render($request, $page, [
            'auth' => Inertia::always(['user' => [
                'id' => $viewer->id,
                'name' => $viewer->name,
                'gender' => $viewer->gender,
                'emailConfirmed' => $viewer->hasVerifiedEmail(),
                'homeUrl' => route(AccountProgress::homeRoute($viewer), [], false),
                'role' => ['id' => $viewer->role_id, 'name' => 'candidate'],
            ]]),
            // Never let a partial reload retain a stale, formerly authorized result.
            $prop => Inertia::always($data),
            ...$extra,
        ]);
    }
}
