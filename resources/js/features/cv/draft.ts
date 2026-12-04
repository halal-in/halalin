import { edit, update } from '@/routes/cv';

export type Answers = Record<string, string>;

export type Field = {
    label: string;
    source: 'profile' | 'answer';
    required: boolean;
    help?: string;
} & (
    | { kind: 'select'; options: string[] }
    | { kind: 'text' | 'textarea'; max_length: number }
);

export type Section = {
    title: string;
    description?: string;
    fields: Record<string, Field>;
};

export type DraftPayload = {
    schema: { sections: Record<string, Section> };
    profile: Record<string, string | null>;
    draft: {
        answers: Answers;
        lock_version: number;
        updated_at: string | null;
    };
};

export class DraftReadError extends Error {
    constructor(public readonly status: number) {
        super('Private draft read failed');
    }
}

export function accessDenied(status: number) {
    return [401, 403, 404, 419].includes(status);
}

function requestOptions(owner: number) {
    return {
        cache: 'no-store',
        credentials: 'same-origin',
        mode: 'same-origin',
        redirect: 'error',
        headers: {
            Accept: 'application/json',
            'X-CV-Editor-Owner': String(owner),
        },
    } satisfies RequestInit;
}

export async function readDraft(
    owner: number,
    signal?: AbortSignal,
): Promise<DraftPayload> {
    const response = await fetch(edit.url(), {
        ...requestOptions(owner),
        signal,
    });
    if (!response.ok) throw new DraftReadError(response.status);
    return response.json();
}

export function writeDraft(
    owner: number,
    answers: Answers,
    lockVersion: number,
) {
    const xsrf = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        ?.slice('XSRF-TOKEN='.length);

    const options = requestOptions(owner);
    return fetch(update.url(), {
        ...options,
        method: 'PUT',
        headers: {
            ...options.headers,
            'Content-Type': 'application/json',
            ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
        },
        body: JSON.stringify({ answers, lock_version: lockVersion }),
    });
}

export function changedAnswers(baseline: Answers, current: Answers): Answers {
    const fields = new Set([...Object.keys(baseline), ...Object.keys(current)]);
    return Object.fromEntries(
        Array.from(fields)
            .filter((id) => (baseline[id] ?? '') !== (current[id] ?? ''))
            .map((id) => [id, current[id] ?? '']),
    );
}

// Laravel TrimStrings removes whitespace and certain invisible code points.
const invisibleEdges = new Set([
    0x00ad, 0x034f, 0x061c, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180e, 0x2800,
    0x3164, 0xfeff, 0xffa0, 0x1d159, 0xe0020,
]);

function isTrimmedEdge(character: string) {
    return (
        character === '\0' ||
        /[\p{White_Space}\u200b-\u200f\u2060-\u206f\u{1d173}-\u{1d17a}]/u.test(
            character,
        ) ||
        invisibleEdges.has(character.codePointAt(0) ?? -1)
    );
}

export function trimAnswer(value: string) {
    const characters = Array.from(value);
    let start = 0;
    let end = characters.length;
    while (start < end && isTrimmedEdge(characters[start])) start++;
    while (end > start && isTrimmedEdge(characters[end - 1])) end--;
    return characters.slice(start, end).join('');
}

export function validateAnswer(
    field: Field,
    value: string,
): string | undefined {
    const text = trimAnswer(value);
    if (field.kind === 'select') {
        if (text && !field.options.includes(text))
            return 'Pilih salah satu opsi yang tersedia.';
    } else if (Array.from(text).length > field.max_length) {
        return 'Gunakan maksimal ' + field.max_length + ' karakter.';
    }
}
