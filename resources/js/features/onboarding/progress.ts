import { edit as editCv } from '@/routes/cv';
import { manage, management } from '@/routes/pendamping';
import { entry } from '@/routes/pendamping/invitation';
import { edit as editProfile } from '@/routes/profile';
import { notice } from '@/routes/verification';

type CommonProgress = {
    emailConfirmed: boolean;
    profileComplete: boolean | null;
};

export type AccountProgress = CommonProgress &
    (
        | {
              role: 'candidate';
              privateCv: 'not_started' | 'saved' | 'unavailable';
          cvPublished: boolean;
              invitation: 'none' | 'outstanding' | 'expired' | 'unavailable';
              association:
                  | 'eligible'
                  | 'none'
                  | 'pending_eligibility'
                  | 'unavailable';
          }
        | { role: 'guardian'; assignmentCount: number | null }
    );

export type StepTone = 'complete' | 'attention' | 'active' | 'unavailable';

export type Step = {
    id:
        | 'email'
        | 'profile'
        | 'identity'
        | 'draft'
        | 'publication'
        | 'invitation'
        | 'association'
        | 'assignments';
    title: string;
    status: string;
    detail: string;
    action?: { label: string; href: string };
    complete?: boolean;
    tone?: StepTone;
};

const cvStatus = {
    not_started: 'Belum ada draf',
    saved: 'Draf tersimpan',
    unavailable: 'Tidak tersedia',
};

const invitationStatus = {
    none: 'Tidak ada undangan terbuka',
    outstanding: 'Menunggu penerimaan',
    expired: 'Kedaluwarsa',
    unavailable: 'Tidak tersedia',
};

const associationStatus = {
    eligible: 'Memenuhi syarat',
    none: 'Belum ada hubungan',
    pending_eligibility: 'Menunggu kelayakan',
    unavailable: 'Tidak tersedia',
};

export function testIdentityStep(status: string | null): Step | null {
    if (!status) return null;

    return {
        id: 'identity',
        title: 'KYC',
        status:
            status === 'approved'
                ? 'Simulasi disetujui'
                : status === 'pending'
                  ? 'Menunggu moderator'
                  : status === 'new'
                    ? 'Belum diajukan'
                    : 'Perlu pengajuan ulang',
        complete: status === 'approved',
        tone:
            status === 'approved'
                ? 'complete'
                : status === 'pending'
                  ? 'active'
                  : 'attention',
        detail: 'Gunakan data simulasi di profil. Jangan unggah dokumen asli. Persetujuan uji tidak memberikan lencana KYC.',
        action: { label: 'Buka identitas uji', href: editProfile.url() },
    };
}

export function progressSteps(
    progress: AccountProgress,
    isVerified?: boolean,
    testIdentity: string | null = null,
): Step[] {
    const account: Step[] = [
        {
            id: 'email',
            title: 'Konfirmasi email',
            status: progress.emailConfirmed
                ? 'Terkonfirmasi'
                : 'Belum dikonfirmasi',
            detail: progress.emailConfirmed
                ? 'Alamat email Anda sudah dikonfirmasi.'
                : 'Buka tautan yang kami kirim ke email Anda untuk melanjutkan.',
            complete: progress.emailConfirmed,
            tone: progress.emailConfirmed ? 'complete' : 'attention',
            action: progress.emailConfirmed
                ? undefined
                : { label: 'Buka konfirmasi email', href: notice.url() },
        },
        {
            id: 'profile',
            title: 'Data profil',
            status: !progress.emailConfirmed
                ? 'Ubah alamat email'
                : progress.profileComplete
                  ? 'Data dasar lengkap'
                  : 'Perlu dilengkapi',
            complete: progress.profileComplete === true,
            tone: !progress.emailConfirmed
                ? 'active'
                : progress.profileComplete
                  ? 'complete'
                  : 'attention',
            detail: progress.emailConfirmed
                ? progress.profileComplete
                    ? 'Perbarui data profil jika ada perubahan.'
                    : 'Lengkapi nama, tanggal lahir, nomor telepon, dan domisili Anda.'
                : 'Anda dapat mengoreksi alamat email di pengaturan akun.',
            action: {
                label: progress.emailConfirmed
                    ? 'Buka pengaturan profil'
                    : 'Ubah alamat email',
                href: editProfile.url(),
            },
        },
        testIdentityStep(testIdentity) ?? {
            id: 'identity',
            title: 'KYC',
            status: !progress.emailConfirmed
                ? 'Menunggu konfirmasi email'
                : isVerified
                  ? 'Terverifikasi'
                  : 'Belum verifikasi',
            complete: isVerified === true,
            tone: !progress.emailConfirmed
                ? 'unavailable'
                : isVerified
                  ? 'complete'
                  : 'attention',
            detail: !progress.emailConfirmed
                ? 'Konfirmasi email sebelum memulai verifikasi.'
                : isVerified
                  ? 'Identitas Anda telah terverifikasi dan lencana Terverifikasi aktif pada profil Zawjan.'
                  : progress.role === 'candidate'
                    ? 'Unggah KTP asli dan swafoto untuk mengaktifkan lencana Terverifikasi Zawjan (usia minimal 19 tahun).'
                    : 'Unggah KTP asli dan swafoto untuk verifikasi identitas Pendamping (usia minimal 18 tahun).',
            action: !progress.emailConfirmed
                ? undefined
                : {
                      label: isVerified
                          ? 'Lihat status verifikasi'
                          : 'Mulai verifikasi KYC',
                      href: '/verifikasi',
                  },
        },
    ];

    if (progress.role === 'guardian') {
        const count = progress.assignmentCount;
        return [
            ...account,
            {
                id: 'assignments',
                title: 'Penugasan Pendamping',
                status:
                    count === null
                        ? 'Tidak tersedia'
                        : count === 0
                          ? 'Belum ada penugasan'
                          : `${count} penugasan`,
                tone:
                    count === null
                        ? 'unavailable'
                        : count > 0
                          ? 'active'
                          : 'attention',
                detail: 'Periksa siapa yang Anda dampingi dan berapa banyak penugasan yang masih bisa Anda terima.',
                action:
                    count === null
                        ? undefined
                        : {
                              label: 'Lihat penugasan',
                              href: management.url(),
                          },
            },
            ...(count === null
                ? []
                : [
                      {
                          id: 'invitation' as const,
                          title: 'Undangan Pendamping',
                          status: 'Dapat dibuka dengan kode',
                          tone: 'active' as const,
                          detail: 'Jika Anda menerima undangan, buka halaman penerimaan untuk memasukkan kode.',
                          action: { label: 'Buka undangan', href: entry.url() },
                      },
                  ]),
        ];
    }

    return [
        ...account,
        {
            id: 'draft',
            title: 'CV pribadi',
            status: cvStatus[progress.privateCv],
            complete: progress.privateCv === 'saved',
            tone:
                progress.privateCv === 'unavailable'
                    ? 'unavailable'
                    : progress.privateCv === 'saved'
                      ? 'complete'
                      : 'attention',
            detail: 'Tulis perkenalan dan harapan Anda. CV perlu persetujuan Anda untuk dipublikasikan.',
            action:
                progress.privateCv === 'unavailable'
                    ? undefined
                    : {
                          label: 'Buka editor CV',
                          href: editCv.url(),
                      },
        },
        {
            id: 'publication',
            title: 'Penerbitan CV',
            status:
                progress.privateCv === 'unavailable'
                    ? 'Tidak tersedia'
                    : progress.cvPublished
                      ? 'Sudah dipublikasikan'
                      : 'Belum dipublikasikan',
            complete: progress.cvPublished,
            tone:
                progress.privateCv === 'unavailable'
                    ? 'unavailable'
                    : progress.cvPublished
                      ? 'complete'
                      : 'attention',
            detail: 'Buka CV Anda, lalu publikasikan. Menyimpan draf tidak otomatis menerbitkan CV.',
            action:
                progress.privateCv === 'unavailable'
                    ? undefined
                    : { label: 'Publikasikan CV', href: editCv.url() },
        },
        {
            id: 'invitation',
            title: 'Undangan Pendamping',
            status: invitationStatus[progress.invitation],
            tone:
                progress.invitation === 'unavailable'
                    ? 'unavailable'
                    : progress.invitation === 'outstanding'
                      ? 'active'
                      : progress.association === 'none'
                        ? 'attention'
                        : 'active',
            detail: 'Undang orang yang Anda percaya untuk mendampingi proses ta’aruf.',
            action:
                progress.invitation === 'unavailable'
                    ? undefined
                    : { label: 'Kelola undangan', href: manage.url() },
        },
        {
            id: 'association',
            title: 'Hubungan Pendamping',
            status: associationStatus[progress.association],
            complete: progress.association === 'eligible',
            tone:
                progress.association === 'unavailable'
                    ? 'unavailable'
                    : progress.association === 'eligible'
                      ? 'complete'
                      : progress.association === 'pending_eligibility'
                        ? 'active'
                        : 'attention',
            detail: 'Periksa kelayakan pendampingan. Akses kasus memerlukan persetujuan terpisah.',
            action:
                progress.association === 'unavailable'
                    ? undefined
                    : {
                          label: 'Lihat hubungan Pendamping',
                          href: management.url(),
                      },
        },
    ];
}

export function suggestedNextStep(
    progress: AccountProgress,
    steps: Step[],
    testIdentity: string | null,
): Step | undefined {
    const find = (id: Step['id']) =>
        steps.find((step) => step.id === id && step.action);
    if (!progress.emailConfirmed) return find('email');
    if (!progress.profileComplete) return find('profile');
    const identity = find('identity');
    if (identity && !identity.complete && testIdentity !== 'pending')
        return identity;
    if (progress.role === 'guardian') {
        return find(progress.assignmentCount ? 'assignments' : 'invitation');
    }
    if (progress.privateCv === 'not_started') return find('draft');
    if (!progress.cvPublished) return find('publication');
}
