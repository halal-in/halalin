import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { CvEditor } from '@/components/cv/cv-editor';
import type { CvAnswers, CvOwnerPageProps } from '@/types/cv';

export default function CvEdit({ schema, profile, draft }: CvOwnerPageProps) {
    const [answers, setAnswers] = useState<CvAnswers>(() => ({
        ...draft.answers,
    }));

    const handleAnswerChange = (fieldId: string, value: string) => {
        setAnswers((current) => {
            const next = { ...current };

            if (value === '') {
                delete next[fieldId];
            } else {
                next[fieldId] = value;
            }

            return next;
        });
    };

    return (
        <>
            <Head title="CV Ta'aruf" />

            <div className="mx-auto w-full max-w-6xl space-y-6">
                <header className="space-y-2">
                    <p className="text-sm font-medium text-[#125B44]">
                        CV pribadi
                    </p>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#0B3B2A] sm:text-3xl">
                        CV Ta'aruf
                    </h1>
                    <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                        Lengkapi biodata untuk proses ta'aruf. Draf pribadi
                        boleh belum lengkap; tanda Wajib menunjukkan kelengkapan
                        untuk publikasi.
                    </p>
                </header>

                <CvEditor
                    schema={schema}
                    profile={profile}
                    answers={answers}
                    onAnswerChange={handleAnswerChange}
                />
            </div>
        </>
    );
}
