import { cn } from '@/lib/utils';

type Props = {
    /** "auto" follows the app's light/dark theme. */
    theme?: 'auto' | 'light' | 'dark';
    tagline?: boolean;
    className?: string;
};

/** Zawjan lockup from public/brand. Set the height via className; width follows. */
export function BrandLogo({
    theme = 'auto',
    tagline = false,
    className,
}: Props) {
    const image = (variant: 'light' | 'dark', visibility?: string) => (
        <img
            src={`/brand/logo-${tagline ? 'tagline-' : ''}${variant}.svg`}
            alt="Zawjan"
            width={283}
            height={tagline ? 83 : 77}
            className={cn('h-8 w-auto max-w-none', className, visibility)}
        />
    );

    if (theme !== 'auto') {
        return image(theme);
    }

    return (
        <>
            {image('light', 'dark:hidden')}
            {image('dark', 'hidden dark:block')}
        </>
    );
}
