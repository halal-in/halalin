import { TriangleAlert } from 'lucide-react';

interface GuardianWarningBannerProps {
    hasGuardian: boolean;
}

export function GuardianWarningBanner({
    hasGuardian,
}: GuardianWarningBannerProps) {
    if (hasGuardian) {
        return null;
    }

    return (
        <div
            role="alert"
            className="mb-6 flex gap-3 rounded-2xl border border-warning-foreground/30 bg-warning p-4 text-sm text-warning-foreground"
        >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
                Akun Anda belum terhubung dengan wali. Proses ta’aruf
                membutuhkan pendampingan wali.
            </p>
        </div>
    );
}
