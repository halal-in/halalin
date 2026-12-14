<?php

namespace App\Actions\Cv;

use App\Models\CvDraft;
use App\Models\User;

class SaveCvDraft
{
    /** @param array<string, string> $answers */
    public function handle(User $user, array $answers, int $version): bool
    {
        $draft = $user->cvDraft()->first();

        if ($draft === null && $version === 0) {
            $draft = $user->cvDraft()->createOrFirst([], [
                'answers' => (object) $answers,
                'lock_version' => 1,
            ]);
        }

        if ($this->matches($draft, $answers)) {
            return true;
        }

        if ($draft === null || $draft->lock_version !== $version || $version === CvDraft::MAX_LOCK_VERSION) {
            return false;
        }

        $written = $user->cvDraft()->where('lock_version', $version)->update([
            'answers' => json_encode((object) $answers, JSON_THROW_ON_ERROR),
            'lock_version' => $version + 1,
        ]);

        return $written === 1 || $this->matches($user->cvDraft()->first(), $answers);
    }

    /** @param array<string, string> $answers */
    private function matches(?CvDraft $draft, array $answers): bool
    {
        if ($draft === null) {
            return false;
        }

        $current = $draft->answers;
        ksort($current);
        ksort($answers);

        return $current === $answers;
    }
}
