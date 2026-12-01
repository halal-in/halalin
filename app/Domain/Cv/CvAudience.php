<?php

namespace App\Domain\Cv;

enum CvAudience: string
{
    case Catalog = 'catalog';
    case Protected = 'protected';
    case OwnerOnly = 'owner_only';

    public function restrictTo(self $limit): self
    {
        return $this->rank() >= $limit->rank() ? $this : $limit;
    }

    private function rank(): int
    {
        return match ($this) {
            self::Catalog => 0,
            self::Protected => 1,
            self::OwnerOnly => 2,
        };
    }
}
