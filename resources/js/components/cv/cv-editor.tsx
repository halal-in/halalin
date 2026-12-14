import { useEffect, useRef, useState } from 'react';
import AlertError from '@/components/alert-error';
import { CvField } from '@/components/cv/cv-field';
import {
    CvProgressSteps,
    type CvProgressStep,
} from '@/components/cv/cv-progress-steps';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import type {
    CvAnswers,
    CvFieldDefinition,
    CvFieldErrors,
    CvProfile,
    CvSchema,
} from '@/types/cv';

type CvEditorProps = {
    schema: CvSchema;
    profile: CvProfile;
    answers: CvAnswers;
    onAnswerChange: (fieldId: string, value: string) => void;
    errors?: CvFieldErrors;
    formErrors?: string[];
    onSave?: () => void;
    processing?: boolean;
    disabled?: boolean;
};

export function CvEditor({
    schema,
    profile,
    answers,
    onAnswerChange,
    errors,
    formErrors = [],
    onSave,
    processing = false,
    disabled = false,
}: CvEditorProps) {
    const sections = Object.entries(schema.sections).map(([id, section]) => ({
        id,
        ...section,
    }));
    const profileValues = profileValueMap(profile);
    const firstSectionId = sections[0]?.id ?? '';

    const [activeSectionId, setActiveSectionId] = useState(firstSectionId);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const hasMounted = useRef(false);

    const activeIndex = Math.max(
        0,
        sections.findIndex((section) => section.id === activeSectionId),
    );
    const activeSection = sections[activeIndex];
    const hasPrevious = activeIndex > 0;
    const hasNext = activeIndex < sections.length - 1;

    const getFieldValue = (
        fieldId: string,
        field: CvFieldDefinition,
    ): string => {
        if (field.source === 'profile') {
            return profileValues[fieldId] ?? '';
        }

        return answers[fieldId] ?? '';
    };

    const steps = sections.map((section) => {
        let requiredFilled = 0;
        let requiredTotal = 0;
        let optionalFilled = 0;
        let optionalTotal = 0;

        for (const [fieldId, field] of Object.entries(section.fields)) {
            const filled = getFieldValue(fieldId, field).trim() !== '';

            if (field.required) {
                requiredTotal += 1;
                if (filled) {
                    requiredFilled += 1;
                }
            } else {
                optionalTotal += 1;
                if (filled) {
                    optionalFilled += 1;
                }
            }
        }

        return {
            id: section.id,
            title: section.title,
            requiredFilled,
            requiredTotal,
            optionalFilled,
            optionalTotal,
        };
    });

    const totalRequired = steps.reduce(
        (total, step) => total + step.requiredTotal,
        0,
    );
    const totalRequiredFilled = steps.reduce(
        (total, step) => total + step.requiredFilled,
        0,
    );
    const progressPercent =
        totalRequired === 0
            ? 100
            : Math.round((totalRequiredFilled / totalRequired) * 100);
    const progressMax = totalRequired === 0 ? 1 : totalRequired;
    const progressNow = totalRequired === 0 ? 1 : totalRequiredFilled;

    const activeStep = steps[activeIndex];

    useEffect(() => {
        if (!hasMounted.current) {
            hasMounted.current = true;
            return;
        }

        headingRef.current?.focus();
    }, [activeSectionId]);

    const goToSection = (id: string) => {
        setActiveSectionId(id);
    };

    const goPrevious = () => {
        if (hasPrevious) {
            setActiveSectionId(sections[activeIndex - 1].id);
        }
    };

    const goNext = () => {
        if (hasNext) {
            setActiveSectionId(sections[activeIndex + 1].id);
        }
    };

    if (sections.length === 0) {
        return (
            <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada bagian CV yang tersedia.
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader className="gap-3">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                        <div className="space-y-1">
                            <CardTitle className="text-base">
                                Kelengkapan CV
                            </CardTitle>
                            <CardDescription>
                                Angka ini menunjukkan isian wajib untuk
                                publikasi. Draf pribadi boleh belum lengkap.
                            </CardDescription>
                        </div>
                        <p className="text-sm font-semibold text-[#125B44]">
                            {totalRequiredFilled} dari {totalRequired} isian
                            wajib
                        </p>
                    </div>
                </CardHeader>
                <CardContent>
                    <div
                        className="h-2 w-full overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label="Isian wajib yang sudah lengkap"
                        aria-valuemin={0}
                        aria-valuemax={progressMax}
                        aria-valuenow={progressNow}
                    >
                        <div
                            className="h-full rounded-full bg-[#125B44] transition-[width]"
                            style={{ width: `${progressPercent}%` }}
                        />
                    </div>
                </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:items-start">
                <div className="lg:sticky lg:top-6">
                    <CvProgressSteps
                        steps={steps}
                        activeId={activeSection?.id ?? ''}
                        onSelect={goToSection}
                    />
                </div>

                <div className="min-w-0 space-y-4">
                    {formErrors.length > 0 && (
                        <AlertError
                            title="Periksa kembali CV Anda"
                            errors={formErrors}
                        />
                    )}

                    <Card>
                        <CardHeader className="gap-2">
                            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                Bagian {activeIndex + 1} dari {sections.length}
                            </p>
                            <h2
                                ref={headingRef}
                                tabIndex={-1}
                                className="rounded-sm text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                                {activeSection.title}
                            </h2>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                {sectionProgressLabel(activeStep)}
                            </p>
                        </CardHeader>

                        <CardContent className="space-y-6">
                            {Object.entries(activeSection.fields).map(
                                ([fieldId, field]) => (
                                    <CvField
                                        key={fieldId}
                                        fieldId={fieldId}
                                        field={field}
                                        value={getFieldValue(fieldId, field)}
                                        onChange={(value) =>
                                            onAnswerChange(fieldId, value)
                                        }
                                        error={getFieldError(errors, fieldId)}
                                        disabled={disabled}
                                    />
                                ),
                            )}
                        </CardContent>
                    </Card>

                    <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                            type="button"
                            variant="outline"
                            className="h-11"
                            onClick={goPrevious}
                            disabled={!hasPrevious || disabled}
                        >
                            Sebelumnya
                        </Button>

                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
                            {onSave && (
                                <Button
                                    type="button"
                                    className="h-11 bg-[#125B44] text-white hover:bg-[#0B3B2A]"
                                    onClick={onSave}
                                    disabled={processing || disabled}
                                >
                                    {processing && <Spinner />}
                                    {processing
                                        ? 'Menyimpan...'
                                        : 'Simpan draf'}
                                </Button>
                            )}

                            <Button
                                type="button"
                                variant={hasNext ? 'default' : 'outline'}
                                className={cn(
                                    'h-11',
                                    hasNext &&
                                        'bg-[#125B44] text-white hover:bg-[#0B3B2A]',
                                )}
                                onClick={goNext}
                                disabled={!hasNext || disabled}
                            >
                                Berikutnya
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function profileValueMap(profile: CvProfile): Record<string, string> {
    return {
        displayName: profile.displayName ?? '',
        city: profile.city ?? '',
    };
}

function getFieldError(
    errors: CvFieldErrors | undefined,
    fieldId: string,
): string | undefined {
    if (!errors) {
        return undefined;
    }

    return errors[`answers.${fieldId}`] ?? errors[fieldId];
}

function sectionProgressLabel(step: CvProgressStep | undefined): string {
    if (!step) {
        return '';
    }

    if (step.requiredTotal === 0) {
        return 'Semua isian pada bagian ini opsional.';
    }

    if (step.requiredFilled === step.requiredTotal) {
        return 'Semua isian wajib pada bagian ini sudah lengkap.';
    }

    return `${step.requiredFilled} dari ${step.requiredTotal} isian wajib sudah diisi.`;
}
