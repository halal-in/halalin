import { publication } from '@/routes/cv';
import type { DraftPayload } from './draft';
import { edit, update } from '@/routes/cv/visibility';
import { cvReadOptions, cvWriteOptions } from './request';

export const audienceLabels = {
    catalog: 'Katalog',
    protected: 'Akses terbatas',
    owner_only: 'Hanya Anda',
};

export type Audience = keyof typeof audienceLabels;
export type Preferences = Record<string, Audience>;

export type VisibilityField = {
    label: string;
    required: boolean;
    hideable: boolean;
    maximum_visibility: Audience;
    options: Audience[];
    desired_visibility: Audience;
    authorized_visibility: Audience | null;
    effective_visibility: Audience | null;
    expansion_requires_republication: boolean;
};

export type VisibilityView = {
    test_publication: boolean;
    state_token: string | null;
    publication_version: number;
    status: 'unpublished' | 'published' | 'withdrawn';
    listed: boolean;
    identity: 'approved' | 'pending' | 'missing' | 'action_needed';
    published_at: string | null;
    restriction_only: boolean;
    preferences: Preferences;
    fields: Record<string, VisibilityField>;
};

export function readVisibility(owner: number, signal: AbortSignal) {
    return fetch(edit.url(), cvReadOptions(owner, signal));
}

export function saveVisibility(
    owner: number,
    view: VisibilityView,
    edits: Preferences,
) {
    return fetch(
        update.url(),
        cvWriteOptions(owner, {
            state_token: view.state_token,
            preferences: { ...view.preferences, ...edits },
        }),
    );
}

export function changePublication(
    owner: number,
    view: VisibilityView,
    action: 'publish' | 'withdraw',
    draft?: DraftPayload,
) {
    return fetch(publication.url(), cvWriteOptions(owner, {
        action,
        state_token: view.state_token,
        ...(action === 'publish' && draft ? {
            lock_version: draft.draft.lock_version,
            profile: draft.profile,
        } : {}),
    }));
}
