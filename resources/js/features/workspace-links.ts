import { Handshake, Inbox, LayoutGrid, MessageSquareText, ShieldCheck } from 'lucide-react';
import { chat } from '@/routes';
import { index as directory } from '@/routes/directory';
import { portal } from '@/routes/guardian';
import { index as pengajuan } from '@/routes/pengajuan';
import { index as taaruf } from '@/routes/taaruf';

export function workspaceLinks(role?: string) {
    const conversation = {
        title: 'Obrolan',
        href: chat.url(),
        icon: MessageSquareText,
        description: 'Buka percakapan dalam proses ta’aruf Anda.',
    };

    if (role === 'guardian') {
        return [
            {
                title: 'Portal Pendamping',
                href: portal.url(),
                icon: ShieldCheck,
                description: 'Pantau proses peserta dampingan dan berikan arahan.',
            },
            {
                title: 'Pengajuan',
                href: pengajuan.url(),
                icon: Inbox,
                description: 'Tinjau undangan pendampingan yang masuk.',
            },
            conversation,
        ];
    }

    if (role !== 'candidate') return [];

    return [
        {
            title: 'Direktori',
            href: directory.url(),
            icon: LayoutGrid,
            description: 'Telusuri profil calon yang memenuhi kriteria.',
        },
        {
            title: 'Pengajuan',
            href: pengajuan.url(),
            icon: Inbox,
            description: 'Pantau pengajuan masuk dan terkirim.',
        },
        {
            title: 'Status Ta’aruf',
            href: taaruf.url(),
            icon: Handshake,
            description: 'Lihat progres 4 tahap dan persetujuan keluarga.',
        },
        conversation,
    ];
}
