import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    Briefcase,
    GraduationCap,
    MapPin,
} from 'lucide-react';
import { useId } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/use-auth';
import { show } from '@/routes/directory';
import type { DirectoryCandidate } from '@/types/directory';

function IkhwanSilhouette({ className }: { className?: string }) {
    const clipId = useId();

    return (
        <svg
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <defs>
                <clipPath id={clipId}>
                    <circle cx="60" cy="60" r="52" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                {/* Peci / kopiah */}
                <path
                    d="M40 33C40 27.5 48.5 24 60 24C71.5 24 80 27.5 80 33L82 47C75.5 44.5 68 43.5 60 43.5C52 43.5 44.5 44.5 38 47L40 33Z"
                    fill="currentColor"
                />
                {/* Rambut samping tipis di bawah peci */}
                <path
                    d="M39 46.5L41.5 53.5L43 49.5C43 46.5 42 45.5 39 46.5Z"
                    fill="currentColor"
                />
                <path
                    d="M81 46.5L78.5 53.5L77 49.5C77 46.5 78 45.5 81 46.5Z"
                    fill="currentColor"
                />
                {/* Garis wajah & telinga */}
                <path
                    d="M41.5 53C38.2 53 36.5 55.6 37 59.5C37.4 62.6 39.2 64.5 42 64.5C43.5 73.5 50.5 80 60 80C69.5 80 76.5 73.5 78 64.5C80.8 64.5 82.6 62.6 83 59.5C83.5 55.6 81.8 53 78.5 53"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                {/* Leher & baju koko berkerah sanghai */}
                <path
                    d="M50 77.5V82.5L46 85.5C32 89 22 96.5 19 110V116H101V110C98 96.5 88 89 74 85.5L70 82.5V77.5"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M46.5 84.5C32.5 88.2 22 96 19 110V116H101V110C98 96 87.5 88.2 73.5 84.5L70 81.8C67.5 85.5 64 87.8 60 88.2C56 87.8 52.5 85.5 50 81.8L46.5 84.5ZM60 95.5L57.5 88.5H62.5L60 95.5Z"
                    fill="currentColor"
                />
            </g>
            {/* Lingkaran luar */}
            <circle
                cx="60"
                cy="60"
                r="53"
                stroke="currentColor"
                strokeWidth="4.2"
            />
        </svg>
    );
}

function AkhwatSilhouette({ className }: { className?: string }) {
    const clipId = useId();

    return (
        <svg
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <defs>
                <clipPath id={clipId}>
                    <circle cx="60" cy="60" r="52" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
                {/* Siluet hijab utama dengan lubang wajah bersih */}
                <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M60 22C45.5 22 36.5 32.5 36 47.5C35.8 55 37.5 63.5 40.5 70C33.5 79.5 26 86.5 18 93.5L16 116H104L102 93.5C94 86.5 86.5 79.5 79.5 70C82.5 63.5 84.2 55 84 47.5C83.5 32.5 74.5 22 60 22ZM60 35C69.5 35 76 43.2 76 54.5C76 66 69 76.5 60 76.5C51 76.5 44 66 44 54.5C44 43.2 50.5 35 60 35Z"
                    fill="currentColor"
                />
                {/* Garis ciput / lipatan dalam hijab atas */}
                <path
                    d="M44.5 49C48.5 41.5 54.5 38.5 60 38.5C65.5 38.5 71.5 41.5 75.5 49"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                />
                {/* Garis lipatan syal hijab di dada */}
                <path
                    d="M36 74C43 87 58 93 84 85"
                    stroke="var(--secondary)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                />
                <path
                    d="M27 92C44 104 76 104 93 92"
                    stroke="var(--secondary)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                />
            </g>
            {/* Lingkaran luar */}
            <circle
                cx="60"
                cy="60"
                r="53"
                stroke="currentColor"
                strokeWidth="4.2"
            />
        </svg>
    );
}

export function SitrPlaceholder({
    compact = false,
    gender,
}: {
    compact?: boolean;
    gender?: 'male' | 'female';
}) {
    const { user } = useAuth();
    // Direktori selalu menampilkan calon lawan jenis dari viewer.
    const candidateGender: 'male' | 'female' =
        gender ?? (user?.gender === 'female' ? 'male' : 'female');

    return (
        <div
            role="img"
            aria-label={
                candidateGender === 'male'
                    ? 'Siluet calon ikhwan (foto terlindungi Sitr)'
                    : 'Siluet calon akhwat (foto terlindungi Sitr)'
            }
            className={`relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-primary/15 bg-secondary/75 text-primary ${
                compact ? 'size-20' : 'h-36 w-full sm:h-40'
            }`}
        >
            {candidateGender === 'male' ? (
                <IkhwanSilhouette
                    className={compact ? 'size-16' : 'size-24 sm:size-26'}
                />
            ) : (
                <AkhwatSilhouette
                    className={compact ? 'size-16' : 'size-24 sm:size-26'}
                />
            )}
            {!compact && (
                <span
                    aria-hidden="true"
                    className="mt-1.5 text-[11px] font-medium tracking-wide text-primary/75"
                >
                    {candidateGender === 'male' ? 'Ikhwan' : 'Akhwat'} · Foto terlindungi
                </span>
            )}
        </div>
    );
}

export function CandidateCard({
    candidate,
}: {
    candidate: DirectoryCandidate;
}) {
    return (
        <Card className="h-full min-w-0 overflow-hidden rounded-2xl border-border bg-card shadow-none transition-colors hover:border-primary/40">
            <CardContent className="flex h-full min-w-0 flex-col gap-3.5">
                <SitrPlaceholder />

                <div className="min-w-0 space-y-2">
                    <h2 className="truncate text-base font-semibold text-foreground">
                        {candidate.displayName}
                    </h2>

                    {(candidate.occupation ||
                        candidate.city ||
                        candidate.education) && (
                        <ul className="space-y-1.5 text-xs text-muted-foreground">
                            {candidate.occupation && (
                                <li className="flex min-w-0 items-center gap-2">
                                    <Briefcase
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0 text-primary/70"
                                    />
                                    <span className="truncate">
                                        {candidate.occupation}
                                    </span>
                                </li>
                            )}
                            {candidate.city && (
                                <li className="flex min-w-0 items-center gap-2">
                                    <MapPin
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0 text-primary/70"
                                    />
                                    <span className="truncate">
                                        {candidate.city}
                                    </span>
                                </li>
                            )}
                            {candidate.education && (
                                <li className="flex min-w-0 items-center gap-2">
                                    <GraduationCap
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0 text-primary/70"
                                    />
                                    <span className="truncate">
                                        {candidate.education}
                                    </span>
                                </li>
                            )}
                        </ul>
                    )}
                </div>

                {candidate.summary && (
                    <p className="line-clamp-2 text-sm leading-relaxed wrap-break-word text-muted-foreground">
                        {candidate.summary}
                    </p>
                )}

                <div className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-border/60 pt-3">
                    {candidate.timeline ? (
                        <Badge className="max-w-[58%] truncate bg-secondary font-medium text-primary">
                            <span className="truncate">
                                {candidate.timeline}
                            </span>
                        </Badge>
                    ) : (
                        <span />
                    )}
                    <Link
                        href={show(candidate.id).url}
                        aria-label={`Lihat profil ${candidate.displayName}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-2"
                    >
                        Lihat profil
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
}
