import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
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
                    size="touch"
                    type="button"
                    variant="outline"
                    disabled={form.processing}
                    className="border border-input bg-card px-5 font-semibold text-foreground hover:bg-accent hover:text-accent-foreground"
                >
                    Batalkan pengajuan
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto rounded-2xl bg-card wrap-anywhere text-card-foreground">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle className="font-serif text-xl font-semibold text-heading">
                            Batalkan pengajuan ke{' '}
                            {interest.counterpart.displayName}?
                        </DialogTitle>
                        <DialogDescription>
                            Setelah dibatalkan, pengajuan ini berakhir dan
                            direktori Anda dapat dibuka kembali. Alasan bersifat
                            opsional dan tidak boleh memuat kontak pribadi.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label
                            htmlFor="cancel_end_reason"
                            className="text-foreground"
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
                            className="rounded-xl border-input bg-card text-foreground placeholder:text-muted-foreground"
                        />
                        <div className="flex items-start justify-between gap-3">
                            <InputError
                                message={form.errors.end_reason}
                                className="text-danger-foreground"
                            />
                            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                                {form.data.end_reason.length}/
                                {MAX_REASON_LENGTH}
                            </span>
                        </div>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                size="touch"
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                className="bg-card"
                            >
                                Kembali
                            </Button>
                        </DialogClose>
                        <Button
                            size="touch"
                            type="submit"
                            variant="destructive"
                            disabled={form.processing}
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
