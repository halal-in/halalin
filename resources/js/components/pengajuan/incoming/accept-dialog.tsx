import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import { useState } from 'react';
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
import { accept } from '@/routes/pengajuan';
import type { InterestCard } from '@/types/pengajuan';

interface AcceptDialogProps {
    interest: InterestCard;
    disabled?: boolean;
}

export function AcceptDialog({
    interest,
    disabled = false,
}: AcceptDialogProps) {
    const [open, setOpen] = useState(false);
    const [processing, setProcessing] = useState(false);

    const handleAccept = () => {
        if (processing) return;

        setProcessing(true);
        router.post(
            accept(interest.id).url,
            {},
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Pengajuan ta\'aruf berhasil diterima.'),
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    toast.error(firstError ?? 'Gagal menerima pengajuan ta\'aruf.');
                },
                onFinish: () => {
                    setProcessing(false);
                    setOpen(false);
                },
            },
        );
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => !processing && setOpen(value)}
        >
            <DialogTrigger asChild>
                <Button
                    size="touch"
                    type="button"
                    disabled={disabled || processing}
                    className="flex-1 font-semibold"
                >
                    Terima
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto rounded-2xl bg-card wrap-anywhere text-card-foreground">
                <DialogHeader>
                    <DialogTitle className="font-serif text-xl font-semibold text-heading">
                        Terima pengajuan dari {interest.counterpart.displayName}
                        ?
                    </DialogTitle>
                    <DialogDescription>
                        Setelah menerima, pengajuan lain akan terkunci selama
                        proses ini berjalan.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button
                            size="touch"
                            type="button"
                            variant="outline"
                            disabled={processing}
                            className="bg-card"
                        >
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        size="touch"
                        type="button"
                        disabled={processing}
                        onClick={handleAccept}
                    >
                        {processing ? 'Memproses...' : 'Ya, terima'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
