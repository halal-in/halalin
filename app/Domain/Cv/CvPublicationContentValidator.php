<?php

namespace App\Domain\Cv;

use App\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type AudienceMap array<string, value-of<CvAudience>>
 * @phpstan-type Snapshot array{answers: array<string, string>, profile: array{displayName: string, city: string}, authorized_visibility: AudienceMap}
 * @phpstan-type CvOther array{id: string, when: string, label: string, max_length: int, min_length?: int}
 * @phpstan-type CvField array{label: string, source: 'answer'|'profile', required: bool, hideable?: bool, kind: 'select', options: list<string>, other?: CvOther}|array{label: string, source: 'answer'|'profile', required: bool, hideable?: bool, kind: 'text'|'textarea', max_length: int, min_length?: int}
 */
final class CvPublicationContentValidator
{
    public static function answerLooksMeaningful(string $text, ?int $minimum): bool
    {
        $compact = preg_replace('/\s+/u', ' ', trim($text)) ?? trim($text);
        if (preg_match('/(.)\1{5,}/u', $compact) === 1) {
            return false;
        }

        preg_match_all('/[\pL\pN]/u', $compact, $alphanumeric);
        $letterRatio = mb_strlen($compact) > 0
            ? count($alphanumeric[0]) / mb_strlen($compact)
            : 0;
        if ($letterRatio < 0.55) {
            return false;
        }

        preg_match_all('/[\pL]+(?:[\'’-][\pL]+)*/u', mb_strtolower($compact), $wordMatches);
        $words = $wordMatches[0];
        if (($minimum ?? 0) >= 30 && count($words) < 3) {
            return false;
        }

        $unique = count(array_unique(array_map('mb_strtolower', $words)));
        if (count($words) > 2 && $unique / count($words) < 0.45) {
            return false;
        }

        return ! preg_match('/(?:asdf|sdfg|dfgh|fghj|qwer|wert|erty|zxcv|xcvb|cvbn)/iu', $compact);
    }

    /**
     * Validate snapshot content and resolve the owner's stored preferences.
     *
     * @param  array<string, mixed>  $answers
     * @param  array<string, mixed>  $systemMaximums
     * @param  array<string, mixed>  $preferences
     * @return Snapshot
     */
    public static function validate(User $owner, array $answers, array $systemMaximums, array $preferences): array
    {
        $fields = self::fields();
        $answerFields = array_filter($fields, static fn (array $field): bool => $field['source'] === 'answer');
        $rules = ['answers' => ['present', 'array:'.implode(',', array_keys($answerFields))]];

        foreach ($fields as $id => $field) {
            $key = ($field['source'] === 'profile' ? 'profile.' : 'answers.').$id;
            $rules[$key] = [
                'bail', $field['required'] ? 'required' : 'sometimes', 'string', 'encoding:UTF-8',
            ];
            if ($field['kind'] === 'select') {
                $rules[$key][] = Rule::in($field['options']);
            } else {
                $rules[$key][] = 'max:'.$field['max_length'];
                if (isset($field['min_length'])) {
                    $rules[$key][] = 'min:'.$field['min_length'];
                }
            }
        }

        $trim = static fn (mixed $value): mixed => is_string($value) ? Str::trim($value) : $value;

        foreach ($answerFields as $parent => $field) {
            $other = $field['other'] ?? null;
            if ($other === null) {
                continue;
            }

            $rules['answers'] = ['present', $rules['answers'][1].','.$other['id']];
            if ($trim($answers[$parent] ?? null) === $other['when']) {
                $rules['answers.'.$other['id']] = ['bail', 'required', 'string', 'encoding:UTF-8', 'max:'.$other['max_length'], 'min:'.($other['min_length'] ?? 1)];
            } else {
                unset($answers[$other['id']]);
            }
        }

        /** @var array{answers: array<string, string>, profile: array{displayName: string, city: string}} $content */
        $content = Validator::make([
            'answers' => array_map($trim, $answers),
            'profile' => [
                'displayName' => $trim($owner->name),
                'city' => $trim($owner->location),
            ],
        ], $rules)->validate();

        foreach ($answerFields as $id => $field) {
            $value = $content['answers'][$id] ?? null;
            if (! is_string($value) || $value === '') {
                continue;
            }

            $minimum = $field['min_length'] ?? null;
            if (($minimum !== null && mb_strlen($value) >= $minimum)
                && self::answerLooksMeaningful($value, $minimum)) {
                continue;
            }

            if ($minimum !== null) {
                throw ValidationException::withMessages([
                    'answers.'.$id => "Jawaban tampak tidak informatif atau kurang jelas. Gunakan minimal {$minimum} karakter dan jelaskan secara bermakna.",
                ]);
            }
        }

        $visibility = self::validateVisibilityShape($systemMaximums, $preferences);
        $desired = self::normalizeStoredPreferences($visibility['desired_visibility'], $visibility['maximum_visibility']);

        return [
            'answers' => array_filter($content['answers'], static fn (string $answer): bool => $answer !== ''),
            'profile' => $content['profile'],
            'authorized_visibility' => array_replace($visibility['maximum_visibility'], $desired),
        ];
    }

    /**
     * @param  array<string, mixed>  $systemMaximums
     * @param  array<string, mixed>  $preferences
     * @return array{desired: AudienceMap, authorized: AudienceMap}
     */
    public static function validateVisibility(array $systemMaximums, array $preferences): array
    {
        $visibility = self::validateVisibilityShape($systemMaximums, $preferences);
        $desired = $visibility['desired_visibility'];
        $maximums = $visibility['maximum_visibility'];
        $normalized = self::normalizeStoredPreferences($desired, $maximums);

        $errors = [];
        foreach ($desired as $id => $value) {
            if ($normalized[$id] !== $value) {
                $errors['desired_visibility.'.$id] = __('The requested audience exceeds the system limit for this field.');
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return [
            'desired' => $desired,
            'authorized' => array_replace($maximums, $desired),
        ];
    }

    /**
     * Clamp recorded optional choices using a validated, complete maximum map.
     *
     * @param  AudienceMap  $preferences
     * @param  AudienceMap  $maximums
     * @return AudienceMap
     */
    public static function normalizeStoredPreferences(array $preferences, array $maximums): array
    {
        foreach ($preferences as $id => $value) {
            $preferences[$id] = CvAudience::from($value)->restrictTo(CvAudience::from($maximums[$id]))->value;
        }

        return $preferences;
    }

    /**
     * @param  array<string, mixed>  $systemMaximums
     * @param  array<string, mixed>  $preferences
     * @return array{maximum_visibility: AudienceMap, desired_visibility: AudienceMap}
     */
    private static function validateVisibilityShape(array $systemMaximums, array $preferences): array
    {
        $fields = self::fields();
        $optionalFields = array_filter($fields, static fn (array $field): bool => self::isHideable($field));
        $audienceRule = ['bail', 'required', 'string', Rule::enum(CvAudience::class)];
        $rules = [
            'maximum_visibility' => ['present', 'array:'.implode(',', array_keys($fields))],
            'desired_visibility' => ['present', 'array:'.implode(',', array_keys($optionalFields))],
            'desired_visibility.*' => $audienceRule,
        ];

        foreach (array_keys($fields) as $id) {
            $rules['maximum_visibility.'.$id] = $audienceRule;
        }

        /** @var array{maximum_visibility: AudienceMap, desired_visibility: AudienceMap} $visibility */
        $visibility = Validator::make([
            'maximum_visibility' => $systemMaximums,
            'desired_visibility' => $preferences,
        ], $rules)->validate();

        return $visibility;
    }

    /**
     * Whether the owner may narrow the audience. Separate from being required.
     *
     * @param  CvField  $field
     */
    public static function isHideable(array $field): bool
    {
        return $field['hideable'] ?? ! $field['required'];
    }

    /**
     * Sections as the editor renders them, with each free-text follow-up as its own input.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function editorSections(): array
    {
        /** @var array<string, array{title: string, fields: array<string, CvField>}> $sections */
        $sections = Config::array('taaruf_cv.sections');

        foreach ($sections as $sectionId => $section) {
            $fields = [];
            foreach ($section['fields'] as $id => $field) {
                $fields[$id] = $field;
                if (isset($field['other'])) {
                    $fields[$field['other']['id']] = [
                        'label' => $field['other']['label'], 'kind' => 'text', 'source' => 'answer',
                        'required' => true, 'max_length' => $field['other']['max_length'], 'min_length' => $field['other']['min_length'] ?? 1,
                        'show_when' => ['field' => $id, 'value' => $field['other']['when']],
                    ];
                }
            }
            $sections[$sectionId]['fields'] = $fields;
        }

        return $sections;
    }

    /** @return array<string, CvField> */
    public static function fields(): array
    {
        /** @var array<string, array{fields: array<string, CvField>}> $sections */
        $sections = Config::array('taaruf_cv.sections');

        return array_merge(...array_column($sections, 'fields'));
    }
}
