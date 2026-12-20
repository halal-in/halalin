<?php

namespace App\Http\Controllers\Cv;

use App\Actions\Cv\CvPublicationLifecycle;
use App\Actions\Cv\CvVisibilityPreferences;
use App\Domain\Cv\CvPublicationConflict;
use App\Domain\Cv\TestCvPublicationAuthority;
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

    public function publication(Request $request, CvVisibilityPreferences $visibility): JsonResponse
    {
        abort_unless(TestCvPublicationAuthority::enabled(), 404);
        $owner = $request->user();
        abort_unless($request->header('X-CV-Editor-Owner') === (string) $owner->id, 403);
        $this->rejectQuery($request);

        $data = Validator::make(['payload' => $request->json()->all()], [
            'payload' => ['required', 'array:action,state_token,lock_version,profile'],
            'payload.action' => ['required', 'in:publish,withdraw'],
            'payload.state_token' => ['present', 'required_if:payload.action,withdraw', 'nullable', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
            'payload.lock_version' => ['required_if:payload.action,publish', 'integer', 'min:1'],
            'payload.profile' => ['required_if:payload.action,publish', 'array:displayName,city'],
            'payload.profile.displayName' => ['required_if:payload.action,publish', 'string'],
            'payload.profile.city' => ['required_if:payload.action,publish', 'string'],
        ])->validate()['payload'];

        // A global authority binding would also enable the unfinished directory.
        $lifecycle = new CvPublicationLifecycle(new TestCvPublicationAuthority($data['profile'] ?? []));
        try {
            if ($data['action'] === 'publish') {
                $lifecycle->publish($owner, $data['lock_version'], $data['state_token']);
            } else {
                $lifecycle->withdraw($owner, $data['state_token']);
            }
        } catch (CvPublicationConflict) {
            return response()->json(['message' => 'Profil, draf, atau publikasi telah berubah.'], 409);
        }

        return response()->json($visibility->read($owner));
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
