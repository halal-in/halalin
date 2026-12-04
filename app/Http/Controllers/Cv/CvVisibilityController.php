<?php

namespace App\Http\Controllers\Cv;

use App\Actions\Cv\CvVisibilityPreferences;
use App\Domain\Cv\CvPublicationConflict;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class CvVisibilityController extends Controller
{
    public function edit(Request $request, CvVisibilityPreferences $visibility): JsonResponse
    {
        $this->ensureEditorOwner($request);
        $this->rejectQuery($request);

        return response()->json($visibility->read($request->user()));
    }

    public function update(Request $request, CvVisibilityPreferences $visibility): JsonResponse
    {
        $this->ensureEditorOwner($request);
        $this->rejectQuery($request);

        /** @var array{state_token: string|null, preferences: array<string, mixed>} $payload */
        $payload = Validator::make(['payload' => $request->isJson() ? $request->json()->all() : $request->request->all()], [
            'payload' => ['present', 'array:state_token,preferences,_token,_method'],
            'payload.state_token' => ['present', 'nullable', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
            'payload.preferences' => ['present', 'array'],
        ])->validate()['payload'];

        try {
            return response()->json($visibility->update($request->user(), $payload['preferences'], $payload['state_token']));
        } catch (CvPublicationConflict $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'errors' => ['visibility_conflict' => [$exception->getMessage()]],
            ], 409);
        }
    }

    private function ensureEditorOwner(Request $request): void
    {
        // A settings dialog opened under another session must not act for the current account.
        $owner = $request->header('X-CV-Editor-Owner');

        abort_if($owner !== null && $owner !== (string) $request->user()->id, 403);
    }

    private function rejectQuery(Request $request): void
    {
        if ($request->query() !== []) {
            throw ValidationException::withMessages(['payload' => 'CV visibility settings do not accept query parameters.']);
        }
    }
}
