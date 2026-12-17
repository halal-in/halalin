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
              invitation: 'none' | 'outstanding' | 'expired' | 'unavailable';
              association: 'eligible' | 'none' | 'pending_eligibility' | 'unavailable';
          }
        | { role: 'guardian'; assignmentCount: number | null }
    );

type Step = {
    title: string;
    status: string;
    detail: string;
    action?: { label: string; href: string };
    complete?: boolean;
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
        title: 'Identitas uji',
        status: status === 'approved' ? 'Simulasi disetujui'
            : status === 'pending' ? 'Menunggu moderator'
            : status === 'new' ? 'Belum diajukan' : 'Perlu pengajuan ulang',
        complete: status === 'approved',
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
            title: 'Konfirmasi email',
            status: progress.emailConfirmed
                ? 'Terkonfirmasi'
                : 'Belum dikonfirmasi',
            detail: 'Konfirmasi alamat email akun Anda.',
            complete: progress.emailConfirmed,
            action: progress.emailConfirmed
                ? undefined
                : { label: 'Buka konfirmasi email', href: notice.url() },
        },
        {
            title: 'Data profil',
            status: !progress.emailConfirmed
                ? 'Menunggu konfirmasi email'
                : progress.profileComplete
                  ? 'Data yang dapat diisi sudah lengkap'
                  : 'Perlu dilengkapi',
            complete: progress.profileComplete === true,
            detail: progress.emailConfirmed
                ? 'Periksa nama, tanggal lahir, nomor telepon, dan domisili di pengaturan.'
                : 'Anda dapat mengoreksi alamat email di pengaturan akun.',
            action: {
                label: progress.emailConfirmed
                    ? 'Buka pengaturan profil'
                    : 'Ubah alamat email',
                href: editProfile.url(),
            },
        },
        testIdentityStep(testIdentity) ?? {
            title: 'Verifikasi identitas',
            status: isVerified ? 'Terverifikasi' : 'Belum verifikasi',
            complete: isVerified === true,
            detail: !progress.emailConfirmed
                ? 'Konfirmasi email sebelum memulai verifikasi.'
                : isVerified
                ? 'Identitas Anda telah terverifikasi dan lencana Terverifikasi aktif pada profil Zawjan.'
                : progress.role === 'candidate'
                  ? 'Unggah KTP asli dan swafoto untuk mengaktifkan lencana Terverifikasi Zawjan (usia minimal 19 tahun).'
                  : 'Unggah KTP asli dan swafoto untuk verifikasi identitas Pendamping (usia minimal 18 tahun).',
            action: !progress.emailConfirmed ? undefined : {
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
                title: 'Penugasan Pendamping',
                status:
                    count === null
                        ? 'Tidak tersedia'
                        : count === 0
                          ? 'Belum ada penugasan'
                          : `${count} penugasan`,
                detail: 'Lihat status penugasan dan kapasitas Pendamping.',
                action:
                    count === null
                        ? undefined
                        : {
                              label: 'Lihat penugasan dan kapasitas',
                              href: management.url(),
                          },
            },
            ...(count === null
                ? []
                : [
                      {
                          title: 'Undangan Pendamping',
                          status: 'Dapat dibuka dengan kode',
                          detail: 'Jika Anda menerima undangan, buka halaman penerimaan untuk memasukkan kode.',
                          action: { label: 'Buka undangan', href: entry.url() },
                      },
                  ]),
        ];
    }

    return [
        ...account,
        {
            title: 'CV pribadi',
            status: cvStatus[progress.privateCv],
            detail: 'Siapkan dan tinjau draf pribadi. Pengaturan visibilitas tersedia melalui editor jika diizinkan.',
            action:
                progress.privateCv === 'unavailable'
                    ? undefined
                    : {
                          label: 'Buka editor dan pratinjau CV',
                          href: editCv.url(),
                      },
        },
        {
            title: 'Penerbitan CV',
            status: 'Belum tersedia',
            detail: 'Penerbitan dan pengungkapan CV kepada pihak lain masih ditunda.',
        },
        {
            title: 'Undangan Pendamping',
            status: invitationStatus[progress.invitation],
            detail: 'Kelola undangan untuk Pendamping pilihan Anda.',
            action:
                progress.invitation === 'unavailable'
                    ? undefined
                    : { label: 'Kelola undangan', href: manage.url() },
        },
        {
            title: 'Hubungan Pendamping',
            status: associationStatus[progress.association],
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
