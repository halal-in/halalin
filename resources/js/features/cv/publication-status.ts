import type { VisibilityView } from './visibility';

export function publicationStatus(view: VisibilityView): {
    label: string;
    detail: string;
} {
    if (view.status === 'withdrawn') {
        return {
            label: 'Publikasi ditarik',
            detail: 'CV tidak tampil ke peserta lain.',
        };
    }
    if (view.status === 'unpublished') {
        return {
            label: 'Belum dipublikasikan',
            detail: 'CV tidak tampil ke peserta lain.',
        };
    }
    if (view.listed) {
        return {
            label: 'Dipublikasikan, tampil ke peserta',
            detail: 'Peserta yang memenuhi syarat dapat melihat CV Anda.',
        };
    }
    if (view.identity !== 'approved') {
        return {
            label:
                view.identity === 'pending'
                    ? 'Dipublikasikan, menunggu KYC'
                    : 'Dipublikasikan, KYC belum lengkap',
            detail: 'CV masih tersembunyi dan akan tampil otomatis setelah KYC disetujui.',
        };
    }

    return {
        label: 'Dipublikasikan, belum tampil',
        detail: 'Periksa kelengkapan data profil Anda.',
    };
}
