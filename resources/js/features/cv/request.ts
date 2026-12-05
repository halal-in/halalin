export function cvReadOptions(owner: number, signal?: AbortSignal) {
    return {
        cache: 'no-store',
        credentials: 'same-origin',
        mode: 'same-origin',
        redirect: 'error',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CV-Editor-Owner': String(owner),
        },
        signal,
    } satisfies RequestInit;
}

export function cvWriteOptions(owner: number, payload: object): RequestInit {
    const xsrf = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.slice('XSRF-TOKEN='.length);
    const options = cvReadOptions(owner);

    return {
        ...options,
        method: 'PUT',
        headers: {
            ...options.headers,
            'Content-Type': 'application/json',
            ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
        },
        body: JSON.stringify(payload),
    };
}
