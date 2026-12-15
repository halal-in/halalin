<?php

namespace App\Http\Controllers\Directory;

use App\Actions\Directory\VisibleCandidates;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Http\Controllers\Controller;
use App\Http\Responses\PrivateInertiaPage;
use App\Models\User;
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
        $field = CvPublicationContentValidator::fields()['education'];
        $options = $field['kind'] === 'select' ? $field['options'] : [];
        $input = Validator::make($request->query(), [
            'q' => ['nullable', 'string', 'encoding:UTF-8', 'max:80'],
            'education' => ['nullable', 'string', Rule::in($options)],
            'cursor' => ['nullable', 'string', 'max:1024'],
        ]);
        abort_if($input->fails(), 422, 'Pencarian atau filter direktori tidak valid.');

        $validated = $input->validated();
        $keyword = trim($validated['q'] ?? '');
        $education = $validated['education'] ?? '';
        $cursor = $validated['cursor'] ?? null;
        $context = hash('sha256', json_encode([$viewer->id, $keyword, $education], JSON_THROW_ON_ERROR));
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

        $result = $candidates->execute($viewer, $keyword, $education, $after);
        if ($result['state'] === 'available') {
            $result['next'] = $result['next'] === null ? null : Crypt::encryptString(json_encode([
                'context' => $context,
                'after' => $result['next'],
            ], JSON_THROW_ON_ERROR));
            $result['filters'] = ['q' => $keyword, 'education' => $education];
            $result['educationOptions'] = $options;
            $result['isFirstPage'] = $after === null;
        }

        return $this->render($request, $viewer, 'directory/index', 'directory', $result);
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

    private function render(Request $request, User $viewer, string $page, string $prop, array $data): Response
    {
        return PrivateInertiaPage::render($request, $page, [
            'auth' => Inertia::always(['user' => [
                'id' => $viewer->id,
                'name' => $viewer->name,
                'role' => ['id' => $viewer->role_id, 'name' => 'candidate'],
            ]]),
            // Never let a partial reload retain a stale, formerly authorized result.
            $prop => Inertia::always($data),
        ]);
    }
}
