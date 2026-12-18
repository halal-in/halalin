import { useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';
import { terminate } from '@/routes/guardian/interests';
import type { GuardianInterestItem } from '@/types/guardian';

interface GuardianControlCardProps {
    interest: GuardianInterestItem;
}

export function GuardianControlCard({ interest }: GuardianControlCardProps) {
    const [isConfirming, setIsConfirming] = useState(false);

    const terminateForm = useForm({
        end_reason: '',
    });

    if (interest.status === 'BERHENTI') {
        return null;
    }

    const handleTerminate = (e: FormEvent) => {
        e.preventDefault();
        if (!terminateForm.data.end_reason.trim()) return;

        terminateForm.post(terminate(interest.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                setIsConfirming(false);
                terminateForm.reset();
            },
        });
    };

    if (!isConfirming) {
        return (
            <div className="pt-2 text-center">
                <button
                    type="button"
                    onClick={() => setIsConfirming(true)}
                    className="text-xs font-medium text-danger-foreground transition-colors hover:text-danger-foreground hover:underline cursor-pointer"
                >
                    Akhiri ta’aruf secara santun
                </button>
            </div>
        );
    }

    return (
        <div className="rounded-2xl border border-danger-foreground/30 bg-card p-5">
            <p className="text-sm font-semibold text-danger-foreground">
                Akhiri ta’aruf secara santun
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Sampaikan alasan yang baik agar kedua keluarga tetap menjaga
                silaturahmi.
            </p>

            <form onSubmit={handleTerminate} className="mt-3.5 space-y-3">
                <input
                    type="text"
                    placeholder="Tuliskan alasan pengakhiran..."
                    value={terminateForm.data.end_reason}
                    onChange={(e) =>
                        terminateForm.setData('end_reason', e.target.value)
                    }
                    className="w-full rounded-xl border border-border/40 bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-[#8C3B2B] focus:bg-card focus:outline-none"
                    required
                />
                {terminateForm.errors.end_reason && (
                    <p className="text-xs text-danger-foreground">
                        {terminateForm.errors.end_reason}
                    </p>
                )}
                <div className="flex gap-2.5 pt-0.5">
                    <button
                        type="button"
                        onClick={() => {
                            setIsConfirming(false);
                            terminateForm.clearErrors();
                        }}
                        className="flex-1 rounded-xl border border-border/40 bg-card px-4 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-background"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        disabled={
                            terminateForm.processing ||
                            !terminateForm.data.end_reason.trim()
                        }
                        className="flex-1 rounded-xl bg-[#8C3B2B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#732F22] disabled:opacity-50"
                    >
                        {terminateForm.processing
                            ? 'Memproses...'
                            : 'Akhiri ta’aruf'}
                    </button>
                </div>
            </form>
        </div>
    );
}
