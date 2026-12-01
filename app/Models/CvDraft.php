<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property array<string, string> $answers
 * @property int $lock_version
 */
#[Fillable(['answers', 'lock_version'])]
class CvDraft extends Model
{
    public const MAX_LOCK_VERSION = 4_294_967_295;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['answers' => 'array', 'lock_version' => 'integer'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
