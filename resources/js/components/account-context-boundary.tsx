import type { HttpExceptionResponse, Page } from '@inertiajs/core';
import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import {
    createContext,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import AlertError from '@/components/alert-error';
import type { Auth } from '@/types';

type AccountContext = {
    isCurrent: (page?: Page) => boolean;
    visitOptions: {
        headers: { 'X-Account-Context': string };
        onBefore: () => boolean;
        onHttpException: (response: HttpExceptionResponse) => false | undefined;
    };
};

const Context = createContext<AccountContext | null>(null);

function isAccountConflict({ status, data }: HttpExceptionResponse): boolean {
    if (status !== 409) {
        return false;
    }

    try {
        const body = typeof data === 'string' ? JSON.parse(data) : data;

        return body?.code === 'account_context_changed';
    } catch {
        return false;
    }
}

export default function AccountContextBoundary({
    children,
}: {
    children: ReactNode;
}) {
    const accountId = usePage().props.auth.user?.id;
    const [owner] = useState(accountId);
    const [discarded, setDiscarded] = useState(false);
    const active = useRef(false);

    if (accountId !== owner && !discarded) {
        setDiscarded(true);
    }

    const blocked = discarded || owner === undefined;

    useLayoutEffect(() => {
        active.current = !blocked;

        return () => {
            active.current = false;
        };
    }, [blocked]);

    const [context] = useState<AccountContext>(() => {
        const discard = () => {
            active.current = false;
            setDiscarded(true);
        };

        return {
            isCurrent: (page) => {
                const auth = page?.props.auth as Auth | undefined;
                if (active.current && page && auth?.user?.id !== owner) {
                    discard();
                }

                return active.current;
            },
            visitOptions: {
                headers: { 'X-Account-Context': String(owner) },
                onBefore: () => active.current,
                onHttpException: (response) => {
                    if (!active.current) {
                        return false;
                    }

                    if (isAccountConflict(response)) {
                        discard();
                        return false;
                    }
                },
            },
        };
    });

    if (blocked) {
        return (
            <AlertError
                title="Akun aktif telah berubah."
                errors={['Buka kembali halaman ini untuk melanjutkan.']}
            />
        );
    }

    return <Context.Provider value={context}>{children}</Context.Provider>;
}

export function useAccountContext() {
    const context = useContext(Context);
    if (!context) {
        throw new Error('An account context boundary is required.');
    }

    return context;
}
