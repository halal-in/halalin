import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import {
    cancelButtonClass,
    dialogDescriptionClass,
    dialogTitleClass,
    lightDialogContent,
    lightSurface,
} from '@/components/pengajuan/incoming/light-surface';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cancel } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

const MAX_REASON_LENGTH = 500;

interface CancelDialogProps {
    interest: InterestCard;
}

export function CancelDialog({ interest }: CancelDialogProps) {
    const [open, setOpen] = useState(false);
    const form = useForm({ end_reason: '' });

    const handleOpenChange = (value: boolean) => {
        if (form.processing) return;

        setOpen(value);

        if (!value) {
            form.clearErrors();
        }
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        if (form.processing) return;

        form.post(cancel(interest.id).url, {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                form.reset();
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    disabled={form.processing}
                    className="h-11 rounded-xl border border-[#1E322B] bg-white px-5 font-semibold text-[#1E322B] hover:bg-[#1E322B] hover:text-white dark:border-[#1E322B] dark:bg-white dark:text-[#1E322B] dark:hover:bg-[#1E322B] dark:hover:text-white"
                >
                    Batalkan pengajuan
                </Button>
            </DialogTrigger>
            <DialogContent className={lightDialogContent}>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle className={dialogTitleClass}>
                            Batalkan pengajuan ke{' '}
                            {interest.counterpart.displayName}?
                        </DialogTitle>
                        <DialogDescription className={dialogDescriptionClass}>
                            Setelah dibatalkan, pengajuan ini berakhir dan
                            direktori Anda dapat dibuka kembali. Alasan bersifat
                            opsional dan tidak boleh memuat kontak pribadi.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label
                            htmlFor="cancel_end_reason"
                            className="text-[#1E322B] dark:text-[#1E322B]"
                        >
                            Alasan (opsional)
                        </Label>
                        <Textarea
                            id="cancel_end_reason"
                            name="end_reason"
                            rows={4}
                            maxLength={MAX_REASON_LENGTH}
                            value={form.data.end_reason}
                            onChange={(event) =>
                                form.setData('end_reason', event.target.value)
                            }
                            aria-invalid={Boolean(form.errors.end_reason)}
                            placeholder="Mohon maaf, saya memutuskan untuk menghentikan pengajuan ini."
                            className={`${lightSurface} border-[#E1E7DF] bg-white text-[#1E322B] placeholder:text-gray-500 focus-visible:border-[#125B44] focus-visible:ring-[#125B44]/30 dark:border-[#E1E7DF] dark:bg-white dark:text-[#1E322B] dark:placeholder:text-gray-500 dark:focus-visible:border-[#125B44] dark:focus-visible:ring-[#125B44]/30`}
                        />
                        <div className="flex items-start justify-between gap-3">
                            <InputError
                                message={form.errors.end_reason}
                                className="text-red-600 dark:text-red-600"
                            />
                            <span className="ml-auto shrink-0 text-xs text-gray-500">
                                {form.data.end_reason.length}/
                                {MAX_REASON_LENGTH}
                            </span>
                        </div>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                className={cancelButtonClass}
                            >
                                Kembali
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            variant="destructive"
                            disabled={form.processing}
                            className="rounded-xl bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:text-white dark:hover:bg-red-700"
                        >
                            {form.processing
                                ? 'Memproses...'
                                : 'Ya, batalkan pengajuan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
