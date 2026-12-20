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
                    type="button"
                    disabled={disabled || processing}
                    className="h-11 flex-1 rounded-xl bg-[#125B44] font-semibold text-white hover:bg-[#0F4C39]"
                >
                    Terima
                </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl bg-card text-card-foreground">
                <DialogHeader>
                    <DialogTitle>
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
                            type="button"
                            variant="outline"
                            disabled={processing}
                            className="rounded-xl bg-card"
                        >
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        disabled={processing}
                        onClick={handleAccept}
                        className="rounded-xl bg-[#125B44] text-white hover:bg-[#0F4C39]"
                    >
                        {processing ? 'Memproses...' : 'Ya, terima'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
