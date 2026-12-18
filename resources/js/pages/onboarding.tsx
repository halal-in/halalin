import { Head, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BadgeCheck,
    Check,
    ChevronRight,
    FileText,
    LockKeyhole,
    Mail,
    MailPlus,
    UserRound,
    UsersRound,
} from 'lucide-react';
import { progressSteps, suggestedNextStep } from '@/features/onboarding/progress';
import type { AccountProgress, Step } from '@/features/onboarding/progress';
import { index as directory } from '@/routes/directory';
import { portal as guardianPortal } from '@/routes/guardian';
import { edit as editProfile } from '@/routes/profile';
import type { Auth } from '@/types';

const icons = {
    email: Mail,
    profile: UserRound,
    identity: BadgeCheck,
    draft: FileText,
    publication: LockKeyhole,
    invitation: MailPlus,
    association: UsersRound,
    assignments: UsersRound,
};

// Pendamping steps for participants live outside this page.
const hiddenForCandidate: Step['id'][] = [
    'publication',
    'invitation',
    'association',
];

function StepList({ title, steps }: { title: string; steps: Step[] }) {
    return (
        <section>
            <h2 className="font-serif text-2xl font-semibold text-heading">
                {title}
            </h2>
            <ul className="mt-3 divide-y divide-[#dce4dc] border-y border-[#dce4dc] dark:divide-white/15 dark:border-white/15">
                {steps.map((step) => {
                    const Icon = icons[step.id];
                    const content = (
                        <>
                            <Icon
                                aria-hidden
                                className="mt-0.5 size-5 shrink-0 text-[#19674c] dark:text-emerald-200"
                                strokeWidth={1.7}
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block font-semibold">
                                    {step.title}
                                </span>
                                <span className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                                    {step.complete && (
                                        <Check
                                            aria-hidden
                                            className="size-4 shrink-0 text-[#137547] dark:text-emerald-300"
                                        />
                                    )}
                                    {step.status}
                                </span>
                                {step.action && (
                                    <span className="sr-only">
                                        {step.action.label}
                                    </span>
                                )}
                            </span>
                            {step.action && (
                                <ChevronRight
                                    aria-hidden
                                    className="size-5 shrink-0 self-center text-[#4b685a] dark:text-emerald-100"
                                />
                            )}
                        </>
                    );
                    return (
                        <li key={step.id}>
                            {step.action ? (
                                <a
                                    href={
                                        step.id === 'profile'
                                            ? editProfile.url({
                                                  query: {
                                                      from: 'onboarding',
                                                  },
                                              })
                                            : step.action.href
                                    }
                                    className="-mx-3 flex items-start gap-4 rounded-xl px-3 py-4 outline-offset-2 transition-colors hover:bg-[#e7efe6] focus-visible:outline-2 focus-visible:outline-current motion-reduce:transition-none dark:hover:bg-white/10"
                                >
                                    {content}
                                </a>
                            ) : (
                                <div className="flex items-start gap-4 py-4">
                                    {content}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default function Onboarding({
    progress,
    testIdentity,
}: {
    testIdentity: string | null;
    progress: AccountProgress;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const steps = progressSteps(
        progress,
        Boolean(auth.user?.is_verified),
        testIdentity,
    );
    const next = suggestedNextStep(progress, steps, testIdentity);
    const candidate = progress.role === 'candidate';
    const identity = steps.filter((step) =>
        candidate
            ? !hiddenForCandidate.includes(step.id) &&
              (progress.emailConfirmed || step.id !== 'draft')
            : ['email', 'profile', 'identity'].includes(step.id),
    );
    const assistance = candidate
        ? []
        : steps.filter((step) =>
              ['assignments', 'invitation'].includes(step.id),
          );
    const awaitingIdentity =
        !next &&
        steps.some((step) => step.id === 'identity' && !step.complete);
    // The CV row in the list is the way into the editor, not this card.
    const action =
        next?.id === 'draft' ||
        next?.id === 'publication' ||
        awaitingIdentity
            ? null
            : next?.action
              ? {
                    ...next.action,
                    href:
                        next.id === 'profile'
                            ? editProfile.url({
                                  query: { from: 'onboarding' },
                              })
                            : next.action.href,
                }
              : {
                    label: candidate
                        ? 'Buka Direktori'
                        : 'Buka Portal Pendamping',
                    href: candidate ? directory.url() : guardianPortal.url(),
                };

    return (
        <>
            <Head title="Langkah memulai" />
            <div
                data-center-page
                className="mx-auto grid w-full max-w-xl items-start gap-8 text-foreground md:max-w-5xl md:grid-cols-[0.92fr_1.08fr] md:items-stretch lg:gap-16"
            >
                <section className="flex h-full flex-col overflow-hidden rounded-2xl bg-feature text-[#f8f6e8]">
                    <div className="px-6 pt-7 lg:px-9 lg:pt-10">
                        <h1 className="font-serif text-[clamp(1.625rem,8vw,2rem)] leading-tight font-semibold text-balance md:text-3xl lg:text-[2.5rem]">
                            Langkah memulai
                        </h1>
                        <p className="mt-4 max-w-md text-base leading-7 text-[#deece1]">
                            {next?.detail ??
                                (awaitingIdentity
                                    ? 'Menunggu verifikasi KYC. Status terbaru tampil pada daftar Verifikasi Identitas.'
                                    : candidate
                                      ? 'Persiapan utama Anda sudah lengkap. Silakan buka direktori calon.'
                                      : 'Persiapan utama Anda sudah lengkap. Pantau peserta dampingan di portal pendamping.')}
                        </p>
                        {action && (
                            <a
                                href={action.href}
                                className="mt-6 inline-flex min-h-12 max-w-full items-center gap-3 rounded-xl bg-[#f9f3d9] px-5 py-3 text-sm font-bold text-[#113e32] outline-offset-4 transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none"
                            >
                                {action.label}{' '}
                                <ArrowRight
                                    aria-hidden
                                    className="size-4 shrink-0"
                                />
                            </a>
                        )}
                    </div>
                    <img
                        src="/zawjan-journey.svg"
                        alt=""
                        width="480"
                        height="245"
                        className="mt-auto h-auto w-full pt-5 md:pt-8"
                    />
                </section>

                <div className="min-w-0 space-y-8 md:flex md:flex-col md:justify-center">
                    <StepList title="Verifikasi Identitas" steps={identity} />
                    {progress.emailConfirmed ? (
                        !candidate && (
                            <StepList title="Pendampingan" steps={assistance} />
                        )
                    ) : (
                        <p className="flex items-start gap-2.5 text-sm leading-6 text-muted-foreground">
                            <LockKeyhole
                                aria-hidden
                                className="mt-1 size-4 shrink-0"
                            />
                            {candidate
                                ? 'Setelah email dikonfirmasi, Anda bisa melengkapi profil dan menyiapkan CV.'
                                : 'Setelah email dikonfirmasi, Anda bisa melengkapi profil dan memeriksa undangan pendampingan.'}
                        </p>
                    )}
                    {candidate &&
                        progress.emailConfirmed &&
                        progress.privateCv !== 'unavailable' && (
                            <p className="flex items-start gap-2.5 text-sm leading-6 text-muted-foreground">
                                <LockKeyhole
                                    aria-hidden
                                    className="mt-1 size-4 shrink-0"
                                />
                                CV perlu persetujuan Anda untuk dipublikasikan
                            </p>
                        )}
                </div>
            </div>
        </>
    );
}
