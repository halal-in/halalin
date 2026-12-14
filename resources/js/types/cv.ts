export type CvFieldKind = 'text' | 'textarea' | 'select';

export type CvFieldSource = 'profile' | 'answer';

export type CvFieldDefinition = {
    label: string;
    kind: CvFieldKind;
    source: CvFieldSource;
    required: boolean;
    max_length?: number;
    options?: string[];
};

export type CvSectionDefinition = {
    title: string;
    fields: Record<string, CvFieldDefinition>;
};

export type CvSchema = {
    sections: Record<string, CvSectionDefinition>;
};

export type CvProfile = {
    displayName: string | null;
    city: string | null;
};

export type CvAnswers = Record<string, string>;

export type CvDraft = {
    answers: CvAnswers;
    lock_version: number;
    updated_at: string | null;
};

export type CvOwnerPageProps = {
    schema: CvSchema;
    profile: CvProfile;
    draft: CvDraft;
};

export type CvFieldErrors = Record<string, string | undefined>;
