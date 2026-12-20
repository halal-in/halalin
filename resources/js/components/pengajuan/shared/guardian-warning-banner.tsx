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
            className="mb-6 flex items-center gap-3 rounded-2xl border border-warning-foreground/30 bg-warning px-4 py-3 text-sm text-warning-foreground"
        >
            <TriangleAlert
                className="h-4 w-4 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
            />
            <p>
                Akun belum terhubung dengan wali. Pendampingan wali diperlukan
                untuk menjalani ta’aruf.
            </p>
        </div>
    );
}
