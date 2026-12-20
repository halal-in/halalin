import assert from 'node:assert/strict';
import test from 'node:test';
import { changedAnswers, mergeConcurrentAnswers } from '../../resources/js/features/cv/answers.ts';

test('mergeConcurrentAnswers preserves newer edits typed while a save is in flight', () => {
    const snapshot = { occupation: 'Insinyur', about: 'Perkenalan awal' };
    const persisted = { occupation: 'Insinyur', about: 'Perkenalan awal' };
    const latest = {
        occupation: 'Insinyur Perangkat Lunak',
        about: 'Perkenalan awal',
    };

    const merged = mergeConcurrentAnswers(persisted, snapshot, latest);

    assert.deepEqual(merged, {
        occupation: 'Insinyur Perangkat Lunak',
        about: 'Perkenalan awal',
    });
    assert.deepEqual(changedAnswers(persisted, merged), {
        occupation: 'Insinyur Perangkat Lunak',
    });
});

test('mergeConcurrentAnswers preserves an intentional clear made during an in-flight save', () => {
    const snapshot = { hobbies: 'Membaca', occupation: 'Guru' };
    const persisted = { hobbies: 'Membaca', occupation: 'Guru' };
    const latest = { hobbies: '', occupation: 'Guru' };

    const merged = mergeConcurrentAnswers(persisted, snapshot, latest);

    assert.deepEqual(merged, { hobbies: '', occupation: 'Guru' });
    assert.deepEqual(changedAnswers(persisted, merged), { hobbies: '' });
});

test('mergeConcurrentAnswers adopts server-normalized values when no newer edits occurred', () => {
    const snapshot = { occupation: '  Ilustrator  ' };
    const persisted = { occupation: 'Ilustrator' };
    const latest = { occupation: '  Ilustrator  ' };

    const merged = mergeConcurrentAnswers(persisted, snapshot, latest);

    assert.deepEqual(merged, { occupation: 'Ilustrator' });
    assert.deepEqual(changedAnswers(persisted, merged), {});
});
