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
 * @phpstan-type CvField array{label: string, source: 'answer'|'profile', required: bool, kind: 'select', options: list<string>}|array{label: string, source: 'answer'|'profile', required: bool, kind: 'text'|'textarea', max_length: int}
 */
final class CvPublicationContentValidator
{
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
                $field['kind'] === 'select' ? Rule::in($field['options']) : 'max:'.$field['max_length'],
            ];
        }

        $trim = static fn (mixed $value): mixed => is_string($value) ? Str::trim($value) : $value;

        /** @var array{answers: array<string, string>, profile: array{displayName: string, city: string}} $content */
        $content = Validator::make([
            'answers' => array_map($trim, $answers),
            'profile' => [
                'displayName' => $trim($owner->name),
                'city' => $trim($owner->location),
            ],
        ], $rules)->validate();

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
        $optionalFields = array_filter($fields, static fn (array $field): bool => ! $field['required']);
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

    /** @return array<string, CvField> */
    public static function fields(): array
    {
        /** @var array<string, array{fields: array<string, CvField>}> $sections */
        $sections = Config::array('taaruf_cv.sections');

        return array_merge(...array_column($sections, 'fields'));
    }
}
