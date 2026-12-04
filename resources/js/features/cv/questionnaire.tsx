import { Check } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { DraftPayload, Field, Section } from './draft';

export function SectionProgress({
    titles,
    current,
    completed,
}: {
    titles: string[];
    current: number;
    completed: number[];
}) {
    return (
        <div className="space-y-2">
            <ol
                aria-label="Bagian CV"
                className="flex flex-wrap gap-1.5 sm:gap-3"
            >
                {titles.map((title, index) => (
                    <li
                        key={title}
                        aria-current={index === current ? 'step' : undefined}
                        className="min-w-8 flex-1"
                    >
                        <span
                            className={cn(
                                'flex size-8 items-center justify-center rounded-full border-2 text-sm font-bold',
                                completed.includes(index) &&
                                    index !== current &&
                                    'border-emerald-800 bg-emerald-800 text-white dark:border-emerald-300 dark:bg-emerald-300 dark:text-emerald-950',
                                index === current &&
                                    'border-emerald-800 text-emerald-900 dark:border-emerald-300 dark:text-emerald-200',
                                !completed.includes(index) &&
                                    index !== current &&
                                    'border-border text-muted-foreground',
                            )}
                        >
                            {completed.includes(index) && index !== current ? (
                                <Check className="size-4" aria-hidden />
                            ) : (
                                index + 1
                            )}
                        </span>
                        <span className="sr-only mt-2 text-sm leading-snug font-medium md:not-sr-only">
                            {title}
                        </span>
                        {completed.includes(index) && index !== current && (
                            <span className="sr-only">
                                {' '}
                                (Bagian telah diperiksa dan disimpan)
                            </span>
                        )}
                    </li>
                ))}
            </ol>
            <p className="text-sm text-muted-foreground md:hidden">
                Bagian {current + 1} dari {titles.length}{' '}
                <span aria-hidden>·</span>{' '}
                <strong className="text-foreground">{titles[current]}</strong>
            </p>
        </div>
    );
}

type FieldControlProps = {
    id: string;
    field: Field;
    value: string;
    error?: string;
    disabled: boolean;
    onChange: (value: string) => void;
};

export function FieldControl({
    id,
    field,
    value,
    error,
    disabled,
    onChange,
}: FieldControlProps) {
    const controlId = 'cv-' + id;
    const helpId = controlId + '-hint';
    const errorId = controlId + '-error';
    const fromProfile = field.source === 'profile';
    const limit =
        field.kind !== 'select' && !fromProfile ? field.max_length : undefined;
    const hasHint = Boolean(field.help || limit || fromProfile);
    const describedBy =
        [hasHint && helpId, error && errorId].filter(Boolean).join(' ') ||
        undefined;
    const control = {
        id: controlId,
        value,
        disabled,
        autoComplete: 'off',
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy,
        onChange: (
            event: ChangeEvent<
                HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >,
        ) => onChange(event.currentTarget.value),
    };
    const controlClass =
        'w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:aria-invalid:border-red-400';

    return (
        <div className="grid gap-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <Label htmlFor={controlId} className="leading-snug">
                    {field.label}
                </Label>
                <span className="text-xs text-muted-foreground">
                    {field.required ? 'Wajib untuk penerbitan' : 'Opsional'}
                </span>
            </div>
            {fromProfile ? (
                <Input
                    {...control}
                    onChange={undefined}
                    readOnly
                    placeholder="Belum diisi"
                    className="h-10 bg-muted dark:aria-invalid:border-red-400"
                />
            ) : field.kind === 'select' ? (
                <select {...control} className={cn(controlClass, 'min-h-10')}>
                    <option value="">Pilih…</option>
                    {field.options.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </select>
            ) : field.kind === 'textarea' ? (
                <textarea
                    {...control}
                    rows={4}
                    className={cn(controlClass, 'resize-y')}
                />
            ) : (
                <Input
                    {...control}
                    className="h-10 dark:aria-invalid:border-red-400"
                />
            )}
            {hasHint && (
                <p
                    id={helpId}
                    className="text-xs leading-relaxed text-muted-foreground"
                >
                    {field.help && <span className="block">{field.help}</span>}
                    {fromProfile && 'Diambil dari profil Anda.'}
                    {limit && 'Maksimal ' + limit + ' karakter.'}
                </p>
            )}
            {error && (
                <p
                    id={errorId}
                    className="text-sm text-red-700 dark:text-red-300"
                >
                    {error}
                </p>
            )}
        </div>
    );
}

export function AnswerText({ value }: { value?: string | null }) {
    return value?.trim() ? (
        <span className="[overflow-wrap:anywhere] whitespace-pre-wrap">
            {value}
        </span>
    ) : (
        <span className="text-muted-foreground">Belum diisi</span>
    );
}

export function DraftPreview({
    sections,
    profile,
    answers,
    onEdit,
}: {
    sections: [string, Section][];
    profile: DraftPayload['profile'];
    answers: DraftPayload['draft']['answers'];
    onEdit: (index: number) => void;
}) {
    return (
        <div className="grid gap-3">
            {sections.map(([id, section], index) => (
                <section
                    key={id}
                    aria-labelledby={'review-' + id}
                    className="min-w-0 rounded-xl border border-border p-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-x-2">
                        <h3
                            id={'review-' + id}
                            className="font-semibold text-emerald-900 dark:text-emerald-200"
                        >
                            {section.title}
                        </h3>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onEdit(index)}
                            aria-label={'Ubah bagian ' + section.title}
                        >
                            Ubah
                        </Button>
                    </div>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                        {Object.entries(section.fields).map(
                            ([fieldId, field]) => (
                                <div
                                    key={fieldId}
                                    className={cn(
                                        'min-w-0',
                                        field.kind === 'textarea' &&
                                            'sm:col-span-2',
                                    )}
                                >
                                    <dt className="text-xs font-semibold text-muted-foreground">
                                        {field.label}
                                    </dt>
                                    <dd className="mt-1 text-sm">
                                        <AnswerText
                                            value={
                                                field.source === 'profile'
                                                    ? profile[fieldId]
                                                    : answers[fieldId]
                                            }
                                        />
                                    </dd>
                                </div>
                            ),
                        )}
                    </dl>
                </section>
            ))}
        </div>
    );
}
