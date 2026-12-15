import { toast } from 'sonner';

/**
 * The moderator panel is front-end only for now: actions that would need the
 * backend show this notice instead of silently doing nothing.
 */
export function demoAction(
    title = 'Fitur belum tersedia',
    description?: string,
) {
    toast(title, {
        description:
            description ??
            'Panel masih dalam mode demo tanpa database, perubahan tidak disimpan.',
    });
}

/** Feedback for an action that changed local state but was not persisted. */
export function demoSaved(title: string) {
    toast.success(title, {
        description: 'Mode demo: perubahan hanya tampil di layar ini.',
    });
}
