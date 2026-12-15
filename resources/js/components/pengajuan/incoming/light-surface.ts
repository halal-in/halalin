/**
 * Paksa permukaan terang secara lokal, walaupun <html> berkelas `dark`.
 *
 * app.css memakai `@theme` (bukan `@theme inline`), sehingga utility shadcn
 * seperti `bg-background` merujuk `var(--color-background)` yang sudah
 * dihitung di :root. Karena itu yang di-override adalah variabel `--color-*`,
 * bukan `--background` dan sejenisnya.
 */
export const lightSurface = [
    '[--color-background:#fff]',
    '[--color-foreground:#1E322B]',
    '[--color-popover:#fff]',
    '[--color-popover-foreground:#1E322B]',
    '[--color-muted-foreground:#5b6b63]',
    '[--color-border:#E1E7DF]',
    '[--color-input:#E1E7DF]',
    '[--color-accent:#F4F6F2]',
    '[--color-accent-foreground:#1E322B]',
    '[--color-ring:#125B44]',
    '[color-scheme:light]',
].join(' ');

/** Isi dialog: permukaan putih, termasuk ikon X penutup bawaan DialogContent. */
export const lightDialogContent = `${lightSurface} rounded-2xl border-[#E1E7DF] bg-white text-[#1E322B] dark:bg-white dark:text-[#1E322B] [&>button:last-child]:text-[#1E322B]`;

export const dialogTitleClass = 'text-[#1E322B] dark:text-[#1E322B]';

export const dialogDescriptionClass = 'text-[#5b6b63] dark:text-[#5b6b63]';

/** Tombol "Batal" (varian outline). */
export const cancelButtonClass =
    'rounded-xl border-[#E1E7DF] bg-white text-[#1E322B] hover:bg-[#F4F6F2] hover:text-[#1E322B] dark:border-[#E1E7DF] dark:bg-white dark:text-[#1E322B] dark:hover:bg-[#F4F6F2] dark:hover:text-[#1E322B]';
