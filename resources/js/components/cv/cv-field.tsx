import { X } from 'lucide-react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { CvFieldDefinition } from '@/types/cv';

type CvFieldProps = {
    fieldId: string;
    field: CvFieldDefinition;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    disabled?: boolean;
};

export function CvField({
    fieldId,
    field,
    value,
    onChange,
    error,
    disabled = false,
}: CvFieldProps) {
    const controlId = `cv-${fieldId}`;
    const hintId = `${controlId}-hint`;
    const errorId = `${controlId}-error`;
    const isProfile = field.source === 'profile';
    const hasLimit = typeof field.max_length === 'number';
    const showCounter = hasLimit && !isProfile;

    const hint = buildHint(field, isProfile);
    const describedBy =
        [hint ? hintId : null, error ? errorId : null]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor={controlId} className="text-sm font-medium">
                    {field.label}
                </Label>
                <Badge
                    variant="outline"
                    className={cn(
                        'border-transparent text-xs',
                        field.required
                            ? 'bg-[#EAF1EC] text-[#125B44]'
                            : 'bg-muted text-muted-foreground',
                    )}
                >
                    {field.required ? 'Wajib' : 'Opsional'}
                </Badge>
            </div>

            {field.kind === 'select' ? (
                <div className="flex items-center gap-2">
                    <Select
                        value={value === '' ? undefined : value}
                        onValueChange={onChange}
                        disabled={disabled || isProfile}
                    >
                        <SelectTrigger
                            id={controlId}
                            className="min-h-11 w-full"
                            aria-readonly={isProfile || undefined}
                            aria-required={field.required || undefined}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={describedBy}
                        >
                            <SelectValue placeholder="Pilih salah satu" />
                        </SelectTrigger>
                        <SelectContent>
                            {field.options?.map((option) => (
                                <SelectItem key={option} value={option}>
                                    {option}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {!field.required && !isProfile && value !== '' && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-11 shrink-0"
                            disabled={disabled}
                            onClick={() => onChange('')}
                            aria-label={`Kosongkan ${field.label}`}
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    )}
                </div>
            ) : field.kind === 'textarea' ? (
                <Textarea
                    id={controlId}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    disabled={disabled}
                    readOnly={isProfile}
                    aria-readonly={isProfile || undefined}
                    aria-required={field.required || undefined}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    maxLength={
                        !isProfile && hasLimit ? field.max_length : undefined
                    }
                    rows={5}
                    className={cn(
                        'min-h-32',
                        isProfile && 'bg-muted/40 text-foreground',
                    )}
                />
            ) : (
                <Input
                    id={controlId}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    disabled={disabled}
                    readOnly={isProfile}
                    aria-readonly={isProfile || undefined}
                    aria-required={field.required || undefined}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    maxLength={
                        !isProfile && hasLimit ? field.max_length : undefined
                    }
                    autoComplete="off"
                    className={cn(
                        'h-11',
                        isProfile && 'bg-muted/40 text-foreground',
                    )}
                />
            )}

            <div className="flex items-start justify-between gap-3">
                {hint ? (
                    <p
                        id={hintId}
                        className="text-xs leading-relaxed text-muted-foreground"
                    >
                        {hint}
                    </p>
                ) : (
                    <span />
                )}

                {showCounter && (
                    <span
                        className="shrink-0 text-xs text-muted-foreground tabular-nums"
                        aria-hidden="true"
                    >
                        {value.length}/{field.max_length}
                    </span>
                )}
            </div>

            <InputError id={errorId} message={error} className="mt-0" />
        </div>
    );
}

function buildHint(field: CvFieldDefinition, isProfile: boolean): string {
    if (isProfile) {
        return 'Diambil dari profil dan tidak dapat diubah di sini.';
    }

    if (field.kind === 'select') {
        return field.required
            ? 'Pilih satu opsi.'
            : 'Pilih satu opsi atau kosongkan.';
    }

    if (typeof field.max_length === 'number') {
        return `Maksimal ${field.max_length} karakter.`;
    }

    return '';
}
