import { Link } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { onboarding } from '@/routes';

export function OnboardingFallback({
    title = 'Lengkapi langkah memulai terlebih dahulu',
    description = 'Lengkapi profil, verifikasi identitas, dan siapkan CV Anda untuk mengakses fitur ini.',
    actionLabel = 'Lengkapi langkah memulai',
}: {
    title?: string;
    description?: string;
    actionLabel?: string;
}) {
    return (
        <Alert>
            <LockKeyhole aria-hidden="true" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>
                {description}
                <div className="mt-2 flex flex-wrap gap-2">
                    <Button asChild>
                        <Link href={onboarding()}>{actionLabel}</Link>
                    </Button>
                </div>
            </AlertDescription>
        </Alert>
    );
}
