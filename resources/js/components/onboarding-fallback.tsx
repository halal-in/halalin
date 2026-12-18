import { Link } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { onboarding } from '@/routes';

export type OnboardingPrompt = {
    step: 'profile' | 'kyc' | 'kyc_pending' | 'kyc_rejected' | 'cv';
    url: string;
};

const steps = {
    profile: ['Lengkapi data profil', 'Lengkapi data profil', 'Buka profil'],
    kyc: [
        'Verifikasi identitas Anda',
        'Selesaikan verifikasi identitas',
        'Buka verifikasi identitas',
    ],
    kyc_pending: [
        'Verifikasi sedang ditinjau',
        'Tunggu hasil verifikasi identitas',
        'Lihat status',
    ],
    kyc_rejected: [
        'Unggah ulang dokumen',
        'Unggah ulang dokumen identitas',
        'Buka verifikasi identitas',
    ],
    cv: ['Terbitkan CV Anda', 'Terbitkan CV Anda', 'Buka CV'],
} as const;

export function OnboardingFallback({
    prompt,
    purpose,
}: {
    prompt?: OnboardingPrompt | null;
    /** Finishes the sentence that starts with the pending step. */
    purpose: string;
}) {
    const [title, lead, action] = prompt
        ? steps[prompt.step]
        : [
              'Lengkapi langkah memulai terlebih dahulu',
              'Lengkapi langkah memulai',
              'Lengkapi langkah memulai',
          ];

    return (
        <Alert>
            <LockKeyhole aria-hidden="true" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>
                {lead} {purpose}
                <div className="mt-2 flex flex-wrap gap-2">
                    <Button asChild>
                        <Link href={prompt?.url ?? onboarding()}>{action}</Link>
                    </Button>
                </div>
            </AlertDescription>
        </Alert>
    );
}
