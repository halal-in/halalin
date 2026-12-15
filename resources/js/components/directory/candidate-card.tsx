import { Link } from '@inertiajs/react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { show } from '@/routes/directory';
import type { DirectoryCandidate } from '@/types/directory';

export function SitrPlaceholder({ compact = false }: { compact?: boolean }) {
    return (
        <div
            role="img"
            aria-label="Foto terlindungi oleh Sitr"
            className={`flex flex-col items-center justify-center gap-2 rounded-xl bg-[#E7EFE7] text-[#125B44] ${compact ? 'h-24 w-20' : 'h-32 w-full sm:h-36'}`}
        >
            <LockKeyhole aria-hidden="true" className="size-5" />
            <span aria-hidden="true" className="text-xs font-medium">
                Sitr
            </span>
        </div>
    );
}

export function CandidateCard({
    candidate,
}: {
    candidate: DirectoryCandidate;
}) {
    return (
        <Card className="h-full min-w-0 rounded-2xl border-[#DEE6DD] bg-white shadow-none">
            <CardContent className="flex h-full flex-col gap-4">
                <SitrPlaceholder />
                <div className="space-y-1 text-sm wrap-break-word text-muted-foreground">
                    <h2 className="text-base font-semibold text-[#1E322B]">
                        {candidate.displayName}
                    </h2>
                    {candidate.occupation && <p>{candidate.occupation}</p>}
                    {candidate.city && <p>{candidate.city}</p>}
                    {candidate.education && <p>{candidate.education}</p>}
                </div>
                {candidate.summary && (
                    <p className="line-clamp-2 text-sm wrap-break-word text-muted-foreground">
                        {candidate.summary}
                    </p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                    {candidate.timeline && (
                        <Badge className="max-w-full bg-[#E7EFE7] whitespace-normal text-[#125B44]">
                            {candidate.timeline}
                        </Badge>
                    )}
                    <Link
                        href={show(candidate.id).url}
                        aria-label={`Lihat profil ${candidate.displayName}`}
                        className="ml-auto inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-[#125B44] hover:underline focus-visible:outline-2"
                    >
                        Lihat profil{' '}
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
}
