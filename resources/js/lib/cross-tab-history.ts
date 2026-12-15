import { router } from '@inertiajs/react';

const epochKey = 'zawjan:history-epoch';
type StorageName = 'localStorage' | 'sessionStorage';

function readEpoch(storage: StorageName): string | null | undefined {
    try {
        return window[storage].getItem(epochKey);
    } catch {
        return undefined;
    }
}

function storeEpoch(storage: StorageName, epoch: string | null): boolean {
    try {
        if (epoch === null) {
            window[storage].removeItem(epochKey);
        } else {
            window[storage].setItem(epochKey, epoch);
        }
        return true;
    } catch {
        return false;
    }
}

function sharedEpoch(): string | undefined {
    const epoch = readEpoch('localStorage');
    return epoch === null ? '' : epoch;
}

function clearHistory(): boolean {
    try {
        router.clearHistory();
        return true;
    } catch {
        // Inertia accesses sessionStorage directly when removing its key.
        return false;
    }
}

export function initializeCrossTabHistory(freshDirectoryPath?: string): void {
    if (typeof window === 'undefined') return;

    let epoch = readEpoch('sessionStorage');
    const initialEpoch = sharedEpoch();
    if (
        epoch === null ||
        (initialEpoch !== undefined && epoch !== initialEpoch)
    ) {
        if (clearHistory() && initialEpoch !== undefined) {
            epoch = initialEpoch;
            storeEpoch('sessionStorage', epoch);
        }
    }

    let awaitingFreshPage = false;
    let freshVisitId: string | undefined;

    function invalidate(current: string): void {
        epoch = current;
        awaitingFreshPage = true;
        freshVisitId = undefined;
        storeEpoch('sessionStorage', null);
        clearHistory();
        router.cancelAll();
    }

    function reconcile(): void {
        const current = sharedEpoch();
        if (current !== undefined && current !== epoch) {
            invalidate(current);
        }
    }

    function beforeRestore(): void {
        reconcile();
        if (!awaitingFreshPage && readEpoch('sessionStorage') === null) {
            const current = sharedEpoch();
            if (current !== undefined) invalidate(current);
        }
        if (awaitingFreshPage) clearHistory();
    }

    function publish(): void {
        const bytes = window.crypto.getRandomValues(new Uint8Array(16));
        const next = Array.from(bytes, (byte) =>
            byte.toString(16).padStart(2, '0'),
        ).join('');
        if (storeEpoch('localStorage', next)) invalidate(next);
    }

    window.addEventListener('storage', (event) => {
        if (event.key === epochKey || event.key === null) reconcile();
    });
    function restoringDirectory(): boolean {
        if (!freshDirectoryPath) return false;
        const path = window.location.pathname.replace(/\/$/, '');
        return (
            path === freshDirectoryPath ||
            path.startsWith(`${freshDirectoryPath}/`)
        );
    }

    function concealDirectory(): void {
        const main = document.querySelector('main');
        if (main) main.hidden = true;
    }

    // Do not replay a previously authorized directory response after a lock,
    // withdrawal or policy change. Let the server reevaluate the destination.
    window.addEventListener(
        'popstate',
        (event) => {
            beforeRestore();
            if (restoringDirectory()) {
                event.stopImmediatePropagation();
                router.cancelAll();
                concealDirectory();
                window.location.reload();
            }
        },
        true,
    );
    window.addEventListener(
        'pagehide',
        (event) => {
            if (event.persisted && restoringDirectory()) concealDirectory();
        },
        true,
    );
    window.addEventListener(
        'pageshow',
        (event) => {
            if (!event.persisted) return;
            beforeRestore();
            if (restoringDirectory()) {
                event.stopImmediatePropagation();
                concealDirectory();
                window.location.reload();
            }
        },
        true,
    );

    router.on('beforeUpdate', ({ detail: { page } }) => {
        if (page.clearHistory) {
            publish();
        } else {
            reconcile();
        }
    });
    router.on('navigate', ({ detail: { page, type } }) => {
        if (type === 'initial' && page.clearHistory) publish();
    });

    // Aborting requests leaves responses already in Inertia's update queue.
    // Keep clearing before restoration until a new full server visit succeeds.
    router.on('start', ({ detail: { visit } }) => {
        if (
            awaitingFreshPage &&
            !visit.prefetch &&
            !visit.async &&
            !visit.preserveUrl &&
            visit.only.length === 0 &&
            visit.except.length === 0 &&
            visit.reset.length === 0
        ) {
            freshVisitId = visit.id;
        }
    });
    router.on('success', ({ detail: { visitId } }) => {
        reconcile();
        if (visitId && visitId === freshVisitId && clearHistory()) {
            awaitingFreshPage = false;
            freshVisitId = undefined;
            storeEpoch('sessionStorage', epoch ?? null);
        }
    });
}
