<?php

namespace App\Http\Controllers\Cv;

use App\Actions\Cv\SaveCvDraft;
use App\Domain\Cv\CvPublicationContentValidator;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cv\SaveCvDraftRequest;
use App\Http\Responses\PrivateInertiaPage;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CvDraftController extends Controller
{
    public function edit(Request $request): HttpResponse
    {
        if (! $request->expectsJson()) {
            return PrivateInertiaPage::render($request, 'cv/editor');
        }

        $this->ensureEditorOwner($request);

        // Returning editors keep local answers and the original lock version.
        if ($request->isMethod('HEAD') && $request->hasHeader('X-CV-Editor-Owner')) {
            return response()->noContent();
        }

        $user = $request->user();
        $draft = $user->cvDraft()->first();

        return response()->json([
            'schema' => ['sections' => CvPublicationContentValidator::editorSections()],
            'profile' => ['displayName' => $user->name, 'city' => $user->location],
            'draft' => [
                'answers' => (object) ($draft->answers ?? []),
                'lock_version' => $draft->lock_version ?? 0,
                'updated_at' => $draft?->updated_at?->toISOString(),
            ],
        ]);
    }

    public function update(SaveCvDraftRequest $request, SaveCvDraft $save): Response|RedirectResponse|JsonResponse
    {
        $this->ensureEditorOwner($request);

        try {
            $saved = $save->handle($request->user(), $request->answers(), $request->integer('lock_version'));
        } catch (QueryException) {
            // Laravel's query exception message may include private SQL bindings.
            Log::error('Private CV draft storage failed.');
            abort(503, __('The draft could not be saved. Please try again.'));
        }

        if ($saved) {
            return $request->expectsJson() ? response()->noContent() : to_route('cv.edit', status: 303);
        }

        $message = __('The draft changed. Reload the latest version before saving again.');

        if ($request->expectsJson()) {
            return response()->json(['message' => $message, 'errors' => ['draft_conflict' => [$message]]], 409);
        }

        return to_route('cv.edit', status: 303)->withErrors(['draft_conflict' => $message]);
    }

    private function ensureEditorOwner(Request $request): void
    {
        // An open editor must not read or write under a different account after a tab switches sessions.
        $owner = $request->header('X-CV-Editor-Owner');

        abort_if($owner !== null && $owner !== (string) $request->user()->id, 403);
    }
}
