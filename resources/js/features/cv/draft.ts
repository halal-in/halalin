import { edit, update } from '@/routes/cv';
import {
    changedAnswers,
    mergeConcurrentAnswers,
    trimAnswer,
} from './answers';
import type { Answers } from './answers';
import { cvReadOptions, cvWriteOptions } from './request';

export { changedAnswers, mergeConcurrentAnswers, trimAnswer };
export type { Answers };

export type Field = {
    label: string;
    source: 'profile' | 'answer';
    required: boolean;
    help?: string;
    show_when?: { field: string; value: string };
} & (
    | { kind: 'select'; options: string[] }
    | { kind: 'text' | 'textarea'; max_length: number; min_length?: number }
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

/** A follow-up input only applies while its parent holds the matching option. */
export function isShown(field: Field, answers: Answers) {
    return (
        !field.show_when ||
        answers[field.show_when.field] === field.show_when.value
    );
}

export class DraftReadError extends Error {
    constructor(public readonly status: number) {
        super('Private draft read failed');
    }
}

export function accessDenied(status: number) {
    return [401, 403, 404, 419].includes(status);
}

export async function checkDraftAccess(owner: number, signal: AbortSignal) {
    const response = await fetch(edit.url(), {
        ...cvReadOptions(owner, signal),
        method: 'HEAD',
    });
    if (response.status !== 204) {
        throw new DraftReadError(response.status);
    }
}

export async function readDraft(
    owner: number,
    signal?: AbortSignal,
): Promise<DraftPayload> {
    const response = await fetch(edit.url(), cvReadOptions(owner, signal));
    if (!response.ok) throw new DraftReadError(response.status);
    return response.json();
}

export function writeDraft(
    owner: number,
    answers: Answers,
    lockVersion: number,
) {
    return fetch(
        update.url(),
        cvWriteOptions(owner, { answers, lock_version: lockVersion }),
    );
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
    } else if (field.min_length && Array.from(text).length > 0 && Array.from(text).length < field.min_length) {
        return `Jawaban perlu minimal ${field.min_length} karakter agar cukup informatif.`;
    } else if (field.min_length && text) {
        const letters = (text.match(/[\p{L}\p{N}]/gu) ?? []).length;
        const words = text
            .toLocaleLowerCase('id-ID')
            .match(/[\p{L}]+(?:['’-][\p{L}]+)*/gu) ?? [];
        const uniqueWords = new Set(words);
        const repeatedCharacter = /(.)\1{5,}/u.test(text);
        const lowLetterRatio = text.length > 0 && letters / text.length < 0.55;
        const tooFewWords = field.min_length >= 30 && words.length < 3;
        const repeatedWords = words.length > 2 && uniqueWords.size / words.length < 0.45;
        const keyboardGibberish = /^[a-z\s]{0,}$/i.test(text) &&
            (/(asdf|sdfg|dfgh|fghj|qwer|wert|erty|zxcv|xcvb|cvbn)/i.test(text) ||
                /^([a-z])(?:\1|\s){8,}$/i.test(text));

        if (repeatedCharacter || lowLetterRatio || tooFewWords ||
            repeatedWords || keyboardGibberish) {
            return 'Jawaban tampak tidak informatif atau acak. Jelaskan dengan kalimat yang jelas dan bermakna.';
        }
    }
}
