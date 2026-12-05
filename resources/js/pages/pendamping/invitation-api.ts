import {
    destroy,
    retry,
    show,
    store,
} from '@/actions/App/Http/Controllers/PendampingInvitationController';

export type Invitation = {
    version: string;
    created_at: string;
    expires_at: string;
};

export type Snapshot =
    | { status: 'none'; invitation: null }
    | { status: 'outstanding' | 'expired'; invitation: Invitation };

export type Delivery = 'not_requested' | 'sent' | 'failed';

export type Operation =
    | { kind: 'issue'; email: string; method: 'code' | 'email' }
    | { kind: 'retry'; email: string; version: string }
    | { kind: 'cancel'; version: string };

export async function invitationRequest(
    accountContext: string,
    signal: AbortSignal,
    operation?: Operation,
) {
    const target = operation
        ? { issue: store, retry, cancel: destroy }[operation.kind]()
        : show();

    const headers = new Headers({
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Pendamping-Redemption-Account': accountContext,
    });
    let body: string | undefined;

    if (operation) {
        headers.set('Content-Type', 'application/json');
        const csrfCookie = document.cookie
            .split('; ')
            .find((cookie) => cookie.startsWith('XSRF-TOKEN='));
        if (csrfCookie) {
            headers.set(
                'X-XSRF-TOKEN',
                decodeURIComponent(csrfCookie.slice('XSRF-TOKEN='.length)),
            );
        }

        switch (operation.kind) {
            case 'issue':
                body = JSON.stringify({
                    recipient_email: operation.email,
                    method: operation.method,
                });
                break;
            case 'retry':
                body = JSON.stringify({
                    recipient_email: operation.email,
                    version: operation.version,
                });
                break;
            case 'cancel':
                body = JSON.stringify({ version: operation.version });
                break;
        }
    }

    const response = await fetch(target.url, {
        method: target.method,
        mode: 'same-origin',
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        headers,
        body,
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    const data: unknown = await response.json().catch(() => null);
    const payload =
        data && typeof data === 'object'
            ? (data as Record<string, unknown>)
            : null;

    return { response, payload };
}

export function isAccountContextChanged(
    response: Response,
    payload: Record<string, unknown> | null,
): boolean {
    return (
        response.status === 409 && payload?.code === 'account_context_changed'
    );
}

export function readSnapshot(
    payload: Record<string, unknown> | null,
): Snapshot | null {
    if (payload?.status === 'none' && payload.invitation === null) {
        return { status: 'none', invitation: null };
    }

    const details = payload?.invitation;
    if (
        (payload?.status === 'outstanding' || payload?.status === 'expired') &&
        details &&
        typeof details === 'object' &&
        'version' in details &&
        typeof details.version === 'string' &&
        'created_at' in details &&
        typeof details.created_at === 'string' &&
        'expires_at' in details &&
        typeof details.expires_at === 'string' &&
        Number.isFinite(Date.parse(details.expires_at))
    ) {
        return {
            status: payload.status,
            invitation: {
                version: details.version,
                created_at: details.created_at,
                expires_at: details.expires_at,
            },
        };
    }

    return null;
}

export function readCredential(
    payload: Record<string, unknown> | null,
): { code: string; delivery: Delivery } | null {
    const code = payload?.code;
    const delivery = payload?.delivery;
    if (
        typeof code === 'string' &&
        code.length > 0 &&
        (delivery === 'not_requested' ||
            delivery === 'sent' ||
            delivery === 'failed')
    ) {
        return { code, delivery };
    }

    return null;
}
