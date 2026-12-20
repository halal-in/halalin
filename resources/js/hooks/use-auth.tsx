import type { PageProps } from "@inertiajs/core";
import { usePage } from "@inertiajs/react";

interface AuthProps extends PageProps {
    auth: {
        user: {
            id: number,
            name: string,
            email: string,
            emailConfirmed: boolean;
            is_verified: boolean,
            is_blocked: boolean;

            role: {
                id: number;
                name: string;
            } | null;
        } | null;
    }
}

export function useAuth() {
    const { auth } = usePage<AuthProps>().props;

    return {
        user: auth?.user ?? null,
    }
}
