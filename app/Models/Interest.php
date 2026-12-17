<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property CarbonInterface|null $sender_approved_at
 * @property CarbonInterface|null $receiver_approved_at
 * @property CarbonInterface|null $sender_guardian_approved_at
 * @property CarbonInterface|null $receiver_guardian_approved_at
 * @property CarbonInterface|null $serious_proposed_at
 * @property CarbonInterface|null $stage4_sender_approved_at
 * @property CarbonInterface|null $stage4_receiver_approved_at
 * @property CarbonInterface|null $stage4_sender_guardian_approved_at
 * @property CarbonInterface|null $stage4_receiver_guardian_approved_at
 * @property CarbonInterface|null $response_expires_at
 * @property CarbonInterface|null $ended_at
 * @property CarbonInterface|null $sender_guardian_chat_approved_at
 * @property CarbonInterface|null $receiver_guardian_chat_approved_at
 */
class Interest extends Model
{
    public const STATUS_JEDA = 'JEDA';

    public const STATUS_LANJUT = 'LANJUT';

    public const STATUS_BERHENTI = 'BERHENTI';

    public const END_DECLINED = 'declined';

    public const END_CANCELLED = 'cancelled';

    public const END_TERMINATED = 'terminated';

    public const END_EXPIRED = 'expired';

    protected $fillable = [
        'sender_id',
        'receiver_id',
        'status', // 'JEDA', 'LANJUT', 'BERHENTI'
        'current_stage',
        'sender_approved_at',
        'receiver_approved_at',
        'sender_guardian_approved_at',
        'receiver_guardian_approved_at',
        'serious_proposed_at',
        'end_reason',
        'stage4_sender_approved_at',
        'stage4_receiver_approved_at',
        'stage4_sender_guardian_approved_at',
        'stage4_receiver_guardian_approved_at',
        'message',
        'response_expires_at',
        'end_type',
        'ended_by',
        'ended_at',
        'sender_guardian_chat_approved_at',
        'receiver_guardian_chat_approved_at',
        'stage', // Panel Moderator: biodata | tanya_jawab | nadhor | khitbah | akad
        'akad_at',
    ];

    protected function casts(): array
    {
        return [
            'sender_assignment_id' => 'integer',
            'receiver_assignment_id' => 'integer',
            'current_stage' => 'integer',
            'sender_approved_at' => 'datetime',
            'receiver_approved_at' => 'datetime',
            'sender_guardian_approved_at' => 'datetime',
            'receiver_guardian_approved_at' => 'datetime',
            'serious_proposed_at' => 'datetime',
            'stage4_sender_approved_at' => 'datetime',
            'stage4_receiver_approved_at' => 'datetime',
            'stage4_sender_guardian_approved_at' => 'datetime',
            'stage4_receiver_guardian_approved_at' => 'datetime',
            'response_expires_at' => 'datetime',
            'ended_by' => 'integer',
            'ended_at' => 'datetime',
            'sender_guardian_chat_approved_at' => 'datetime',
            'receiver_guardian_chat_approved_at' => 'datetime',
            'akad_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'receiver_id');
    }

    /** Shortlist only. Recheck the exact eligible pair before disclosing the case. */
    public function scopeForGuardian(Builder $query, User $user): void
    {
        $ids = $user->pendampingAssignments()->select('id');
        $legacy = $user->wards()->select('ward_user_id');
        $query->where(fn ($cases) => $cases
            ->whereIn('sender_assignment_id', $ids)
            ->orWhereIn('receiver_assignment_id', $ids)
            ->orWhere(fn ($q) => $q->whereNull('sender_assignment_id')->whereNull('receiver_assignment_id')
                ->where(fn ($sides) => $sides->whereIn('sender_id', $legacy)->orWhereIn('receiver_id', $legacy))));
    }

    public function chatRoom()
    {
        return $this->hasOne(ChatRoom::class);
    }

    public function isFourPartyApproved(): bool
    {
        return ! is_null($this->sender_approved_at)
            && ! is_null($this->receiver_approved_at)
            && ! is_null($this->sender_guardian_approved_at)
            && ! is_null($this->receiver_guardian_approved_at);
    }

    public function isStage4FourPartyApproved(): bool
    {
        return ! is_null($this->stage4_sender_approved_at)
            && ! is_null($this->stage4_receiver_approved_at)
            && ! is_null($this->stage4_sender_guardian_approved_at)
            && ! is_null($this->stage4_receiver_guardian_approved_at);
    }

    /**
     * Pengajuan masih menunggu jawaban calon penerima.
     */
    public function isAwaitingResponse(): bool
    {
        return $this->status === self::STATUS_JEDA
            && $this->current_stage === 1
            && is_null($this->receiver_approved_at);
    }

    /**
     * Batas jawab sudah lewat. Tanpa batas jawab berarti tidak kedaluwarsa.
     */
    public function isResponseExpired(): bool
    {
        return ! is_null($this->response_expires_at)
            && $this->response_expires_at->lessThanOrEqualTo(now());
    }

    /**
     * Akhiri pengajuan yang lewat batas jawab. Pembaruan bersyarat di database
     * agar tidak menimpa jawaban yang masuk pada saat bersamaan.
     *
     * @return bool true jika pengajuan ini baru saja ditandai kedaluwarsa
     */
    public function markExpiredIfNeeded(): bool
    {
        if (! $this->isAwaitingResponse() || ! $this->isResponseExpired()) {
            return false;
        }

        $affected = self::query()
            ->whereKey($this->getKey())
            ->where(fn (Builder $query) => self::constrainOverdue($query))
            ->update([
                'status' => self::STATUS_BERHENTI,
                'end_type' => self::END_EXPIRED,
                'ended_at' => now(),
            ]);

        $this->refresh();

        return $affected > 0;
    }

    /**
     * Pengajuan yang belum berakhir dan tidak sedang menunggu jawaban yang
     * sudah lewat batas.
     *
     * @param  Builder<Interest>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('status', '!=', self::STATUS_BERHENTI)
            ->whereNot(fn (Builder $query) => self::constrainOverdue($query));
    }

    /**
     * User terkunci oleh proses lain: sebagai pengirim, atau sebagai penerima
     * yang sudah menerima. Pengajuan masuk yang belum dijawab tidak mengunci.
     */
    public static function userHasActiveProcess(int $userId, ?int $exceptInterestId = null): bool
    {
        return self::query()
            ->activeCommitmentsFor($userId)
            ->when($exceptInterestId !== null, fn (Builder $query) => $query->whereKeyNot($exceptInterestId))
            ->exists();
    }

    /** @param Builder<Interest> $query */
    public function scopeActiveCommitmentsFor(Builder $query, int|string $user): void
    {
        // A column is used only for a correlated query against the target accounts.
        $match = is_int($user) ? 'where' : 'whereColumn';
        $query->active()->where(function (Builder $query) use ($match, $user) {
            $query->{$match}('interests.sender_id', $user)
                ->orWhere(fn (Builder $query) => $query->{$match}('interests.receiver_id', $user)
                    ->whereNotNull('receiver_approved_at'));
        });
    }

    /**
     * Menunggu jawaban dan sudah lewat batas jawab. `whereNotNull` wajib agar
     * negasinya di `scopeActive` tidak bernilai NULL.
     *
     * @param  Builder<Interest>  $query
     */
    private static function constrainOverdue(Builder $query): void
    {
        $query->where('status', self::STATUS_JEDA)
            ->where('current_stage', 1)
            ->whereNull('receiver_approved_at')
            ->whereNotNull('response_expires_at')
            ->where('response_expires_at', '<=', now());
    }
}
