<?php

namespace App\Http\Requests\Cv;

use App\Domain\Cv\CvPublicationContentValidator;
use App\Models\CvDraft;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class SaveCvDraftRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function validationData(): array
    {
        return $this->isJson() ? $this->json()->all() : $this->request->all();
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        /** @var array<string, array{fields: array<string, array{source: string, kind: 'select', options: list<string>}|array{source: string, kind: 'text'|'textarea', max_length: int}>}> $sections */
        $sections = CvPublicationContentValidator::editorSections();
        $fields = array_filter(
            array_merge(...array_column($sections, 'fields')),
            static fn (array $field): bool => $field['source'] === 'answer',
        );

        $rules = [
            'answers' => ['present', 'array:'.implode(',', array_keys($fields))],
            'lock_version' => ['bail', 'required', 'integer:strict', 'min:0', 'max:'.CvDraft::MAX_LOCK_VERSION],
        ];

        foreach ($fields as $id => $field) {
            $rules['answers.'.$id] = [
                // Blank strings clear a field; explicit null stays invalid (see bootstrap/app.php).
                'bail', 'sometimes', 'string', 'encoding:UTF-8',
                $field['kind'] === 'select' ? Rule::in($field['options']) : 'max:'.$field['max_length'],
            ];
            if ($field['kind'] !== 'select' && isset($field['min_length'])) {
                $rules['answers.'.$id][] = 'min:'.$field['min_length'];
            }
        }

        return $rules;
    }

    /** @return list<\Closure(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $allowed = array_flip(['answers', 'lock_version', '_token', '_method']);

            if (array_diff_key($this->validationData(), $allowed) !== []) {
                $validator->errors()->add('payload', __('The draft payload contains unexpected fields.'));
            }

            /** @var array<string, array{source: string, kind: string, min_length?: int}> $fields */
            $fields = array_filter(
                array_merge(...array_column(CvPublicationContentValidator::editorSections(), 'fields')),
                static fn (array $field): bool => $field['source'] === 'answer',
            );
            foreach ($fields as $id => $field) {
                $value = $this->input('answers.'.$id);
                $minimum = $field['min_length'] ?? null;
                if (is_string($value) && trim($value) !== '' && $minimum !== null
                    && ! CvPublicationContentValidator::answerLooksMeaningful(trim($value), $minimum)) {
                    $validator->errors()->add(
                        'answers.'.$id,
                        'Jawaban tampak tidak informatif atau acak. Jelaskan dengan kalimat yang jelas dan bermakna.',
                    );
                }
            }
        }];
    }

    /** @return array<string, string> */
    public function answers(): array
    {
        /** @var array<string, string> $answers */
        $answers = $this->validated('answers');

        return array_filter($answers, static fn (string $answer): bool => $answer !== '');
    }

    protected function failedValidation(Validator $validator): void
    {
        if ($this->expectsJson()) {
            parent::failedValidation($validator);
        }

        // The default web validation handler flashes the request input.
        throw new HttpResponseException(to_route('cv.edit', status: 303)->withErrors($validator));
    }
}
