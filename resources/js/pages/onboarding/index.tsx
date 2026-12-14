import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Clock,
    ShieldAlert,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

export type IdentityStatus =
    | 'not_started'
    | 'submitting'
    | 'automated_check'
    | 'needs_manual_review'
    | 'approved'
    | 'rejected'
    | 'unavailable';

export type CvStatus = 'not_started' | 'draft' | 'published';

export type PendampingStatus =
    | 'not_invited'
    | 'sent'
    | 'accepted'
    | 'declined'
    | 'expired';

type StepState = 'done' | 'submitted' | 'current' | 'todo';

type StepKey = 'account' | 'identity' | 'cv' | 'pendamping';

type StepItem = {
    key: StepKey;
    label: string;
    state: StepState;
    statusBadge: string;
    detail: string;
    href?: string;
    ctaLabel?: string;
};

type Props = {
    emailConfirmed?: boolean;
    identityStatus?: IdentityStatus;
    cvStatus?: CvStatus;
    pendampingStatus?: PendampingStatus;
    stepUrls?: Partial<
        Record<'identity' | 'cv' | 'pendamping' | 'catalog', string>
    >;
};

const STATE_ACCESSIBLE_LABEL: Record<StepState, string> = {
    done: 'Selesai',
    submitted: 'Dikirim dan menunggu tinjauan',
    current: 'Langkah saat ini',
    todo: 'Belum dimulai',
};

const IDENTITY_DETAIL: Record<IdentityStatus, string> = {
    not_started:
        'Unggah dokumen identitas dan swafoto untuk pemeriksaan usia dan identitas.',
    submitting: 'Dokumen sedang dikirim untuk pemeriksaan.',
    automated_check:
        'Identitas dan usia Anda sedang diperiksa. Anda tetap dapat mengisi CV, namun belum dapat membuka katalog calon.',
    needs_manual_review:
        'Dokumen dikirim dan sedang menunggu tinjauan manual oleh moderator.',
    approved: 'Identitas dan ketentuan usia telah terverifikasi.',
    rejected: 'Perlu perbaikan dokumen. Silakan unggah ulang dengan jelas.',
    unavailable:
        'Layanan pemeriksaan identitas sementara tidak tersedia. Progres lain tetap tersimpan.',
};

const PENDAMPING_DETAIL: Record<PendampingStatus, string> = {
    not_invited: 'Nominasikan Pendamping Ta’aruf dewasa (18+) yang terpercaya.',
    sent: 'Undangan telah dikirim dan menunggu persetujuan pendamping.',
    accepted: 'Pendamping telah menerima undangan.',
    declined: 'Undangan ditolak. Anda dapat mengundang pendamping lain.',
    expired: 'Undangan kedaluwarsa. Kirim undangan baru untuk melanjutkan.',
};

function resolveIdentityState(status: IdentityStatus): {
    state: StepState;
    badge: string;
} {
    if (status === 'approved') {
        return { state: 'done', badge: 'Selesai' };
    }
    if (
        status === 'submitting' ||
        status === 'automated_check' ||
        status === 'needs_manual_review'
    ) {
        return { state: 'submitted', badge: 'Dikirim · Menunggu tinjauan' };
    }
    if (status === 'rejected') {
        return { state: 'current', badge: 'Perlu perbaikan' };
    }
    if (status === 'unavailable') {
        return { state: 'current', badge: 'Sementara tidak tersedia' };
    }
    return { state: 'current', badge: 'Belum dimulai' };
}

function buildSteps({
    emailConfirmed,
    identityStatus,
    cvStatus,
    pendampingStatus,
    stepUrls,
}: Required<Omit<Props, 'stepUrls'>> & {
    stepUrls?: Props['stepUrls'];
}): StepItem[] {
    const identity = resolveIdentityState(identityStatus);

    const cvState: StepState =
        cvStatus === 'published'
            ? 'done'
            : cvStatus === 'draft'
              ? 'current'
              : 'todo';

    const cvBadge =
        cvStatus === 'published'
            ? 'Selesai · Terbit'
            : cvStatus === 'draft'
              ? 'Draf tersimpan'
              : 'Belum dimulai';

    const cvDetail =
        cvStatus === 'published'
            ? 'CV ta’aruf telah terbit dan siap ditinjau saat perkenalan.'
            : cvStatus === 'draft'
              ? 'Draf CV Anda tersimpan. Lanjutkan pengisian kapan saja.'
              : 'Lengkapi biodata terstruktur untuk perkenalan ta’aruf.';

    const pendampingState: StepState =
        pendampingStatus === 'accepted'
            ? 'done'
            : pendampingStatus === 'sent'
              ? 'submitted'
              : 'todo';

    const pendampingBadge =
        pendampingStatus === 'accepted'
            ? 'Selesai'
            : pendampingStatus === 'sent'
              ? 'Dikirim · Menunggu persetujuan'
              : pendampingStatus === 'declined'
                ? 'Ditolak'
                : pendampingStatus === 'expired'
                  ? 'Kedaluwarsa'
                  : 'Belum dimulai';

    return [
        {
            key: 'account',
            label: 'Data akun',
            state: emailConfirmed ? 'done' : 'current',
            statusBadge: emailConfirmed
                ? 'Selesai'
                : 'Menunggu konfirmasi email',
            detail: emailConfirmed
                ? 'Alamat email akun telah dikonfirmasi.'
                : 'Konfirmasi alamat email Anda melalui tautan yang dikirimkan ke kotak masuk.',
        },
        {
            key: 'identity',
            label: 'Verifikasi identitas',
            state: identity.state,
            statusBadge: identity.badge,
            detail: IDENTITY_DETAIL[identityStatus],
            href: stepUrls?.identity,
            ctaLabel:
                identity.state === 'current'
                    ? 'Lengkapi verifikasi'
                    : 'Lihat status',
        },
        {
            key: 'cv',
            label: "CV ta'aruf",
            state: cvState,
            statusBadge: cvBadge,
            detail: cvDetail,
            href: stepUrls?.cv,
            ctaLabel:
                cvStatus === 'published'
                    ? 'Lihat CV'
                    : cvStatus === 'draft'
                      ? 'Lanjutkan draf'
                      : 'Isi CV',
        },
        {
            key: 'pendamping',
            label: 'Pendamping',
            state: pendampingState,
            statusBadge: pendampingBadge,
            detail: PENDAMPING_DETAIL[pendampingStatus],
            href: stepUrls?.pendamping,
            ctaLabel:
                pendampingState === 'done' || pendampingState === 'submitted'
                    ? 'Lihat status'
                    : 'Undang pendamping',
        },
    ];
}

function StepBadge({ state, text }: { state: StepState; text: string }) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                state === 'done' && 'bg-[#E8F5EE] text-[#137547]',
                state === 'submitted' && 'bg-[#FEF3C7] text-[#92400E]',
                state === 'current' && 'bg-[#E8F5EE] text-[#093721]',
                state === 'todo' && 'bg-[#F1F5F9] text-[#475569]',
            )}
        >
            {text}
        </span>
    );
}

export default function OnboardingIndex({
    emailConfirmed = false,
    identityStatus = 'not_started',
    cvStatus = 'not_started',
    pendampingStatus = 'not_invited',
    stepUrls,
}: Props) {
    const steps = buildSteps({
        emailConfirmed,
        identityStatus,
        cvStatus,
        pendampingStatus,
        stepUrls,
    });

    const completedCount = steps.filter((s) => s.state === 'done').length;
    const isReady = completedCount === steps.length;

    return (
        <>
            <Head title="Persiapan Akun" />

            <div className="mx-auto max-w-3xl text-[#0F172A]">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href={dashboard()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-[#137547] transition-colors hover:bg-[#E8F5EE] focus-visible:ring-[3px] focus-visible:ring-[#137547]/30 focus-visible:outline-none"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Keluar &amp; lanjutkan nanti
                    </Link>

                    <span className="text-sm font-medium text-[#475569]">
                        {completedCount} dari {steps.length} tahap selesai
                    </span>
                </div>

                <header className="mb-6">
                    <p className="text-sm font-semibold tracking-wide text-[#137547] uppercase">
                        Langkah awal peserta
                    </p>
                    <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#093721]">
                        Persiapan menuju ta&apos;aruf
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        Status di bawah ini mencerminkan kondisi akun Anda saat
                        ini. Anda dapat keluar kapan saja dan melanjutkan dari
                        tahap terakhir yang tersimpan.
                    </p>
                </header>

                {isReady && (
                    <div
                        role="status"
                        className="mb-6 flex flex-col justify-between gap-4 rounded-[16px] border border-[#137547]/25 bg-[#E8F5EE] p-5 sm:flex-row sm:items-center"
                    >
                        <div className="flex items-start gap-3">
                            <CheckCircle2
                                className="mt-0.5 size-5 shrink-0 text-[#137547]"
                                aria-hidden="true"
                            />
                            <div>
                                <p className="font-semibold text-[#093721]">
                                    Semua tahap persiapan telah selesai
                                </p>
                                <p className="mt-0.5 text-sm text-[#475569]">
                                    Akun Anda siap untuk melihat katalog calon
                                    peserta.
                                </p>
                            </div>
                        </div>

                        {stepUrls?.catalog ? (
                            <Link
                                href={stepUrls.catalog}
                                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#137547] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-[#137547]/40 focus-visible:outline-none"
                            >
                                Buka katalog
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        ) : (
                            <Link
                                href={dashboard()}
                                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[#137547] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0F5E39] focus-visible:ring-[3px] focus-visible:ring-[#137547]/40 focus-visible:outline-none"
                            >
                                Ke dasbor
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        )}
                    </div>
                )}

                <section
                    aria-label="Daftar tahap persiapan"
                    className="rounded-[16px] border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6"
                >
                    <ol className="flex flex-col divide-y divide-[#E2E8F0]">
                        {steps.map((step, index) => (
                            <li
                                key={step.key}
                                aria-current={
                                    step.state === 'current'
                                        ? 'step'
                                        : undefined
                                }
                                className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                            >
                                <div className="flex items-start gap-3.5">
                                    <span
                                        className={cn(
                                            'flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold',
                                            step.state === 'done' &&
                                                'border-[#137547] bg-[#137547] text-white',
                                            step.state === 'submitted' &&
                                                'border-[#D97706] bg-[#FEF3C7] text-[#92400E]',
                                            step.state === 'current' &&
                                                'border-[#137547] bg-white text-[#137547]',
                                            step.state === 'todo' &&
                                                'border-[#CBD5E1] bg-white text-[#64748B]',
                                        )}
                                    >
                                        {step.state === 'done' ? (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        ) : step.state === 'submitted' ? (
                                            <Clock
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            index + 1
                                        )}
                                    </span>

                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-base font-semibold text-[#0F172A]">
                                                {step.label}
                                            </h2>
                                            <StepBadge
                                                state={step.state}
                                                text={step.statusBadge}
                                            />
                                            <span className="sr-only">
                                                :{' '}
                                                {
                                                    STATE_ACCESSIBLE_LABEL[
                                                        step.state
                                                    ]
                                                }
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                                            {step.detail}
                                        </p>
                                    </div>
                                </div>

                                {step.href && step.ctaLabel && (
                                    <Link
                                        href={step.href}
                                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#137547] transition-colors hover:border-[#137547] hover:bg-[#E8F5EE]/60 focus-visible:ring-[3px] focus-visible:ring-[#137547]/30 focus-visible:outline-none"
                                    >
                                        {step.ctaLabel}
                                        <ArrowRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ol>
                </section>

                <aside className="mt-6 flex items-start gap-3 rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
                    <ShieldAlert
                        className="mt-0.5 size-5 shrink-0 text-[#137547]"
                        aria-hidden="true"
                    />
                    <p className="leading-relaxed">
                        Verifikasi identitas hanya memeriksa kecocokan identitas
                        dan batas usia minimal, dan tidak membuktikan status
                        perkawinan, niat pribadi, maupun hubungan hukum dengan
                        pendamping.
                    </p>
                </aside>
            </div>
        </>
    );
}
