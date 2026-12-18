export type Answers = Record<string, string>;

export function changedAnswers(baseline: Answers, current: Answers): Answers {
    const fields = new Set([...Object.keys(baseline), ...Object.keys(current)]);
    return Object.fromEntries(
        Array.from(fields)
            .filter((id) => (baseline[id] ?? '') !== (current[id] ?? ''))
            .map((id) => [id, current[id] ?? '']),
    );
}

// Keep edits typed while an earlier save was in flight instead of overwriting them with the older response.
export function mergeConcurrentAnswers(
    persisted: Answers,
    snapshot: Answers,
    latest: Answers,
): Answers {
    const concurrent = changedAnswers(snapshot, latest);
    if (Object.keys(concurrent).length === 0) return persisted;
    return { ...persisted, ...concurrent };
}

// Laravel TrimStrings removes whitespace and certain invisible code points.
const invisibleEdges = new Set([
    0x00ad, 0x034f, 0x061c, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180e, 0x2800,
    0x3164, 0xfeff, 0xffa0, 0x1d159, 0xe0020,
]);

function isTrimmedEdge(character: string) {
    return (
        character === '\0' ||
        /[\p{White_Space}\u200b-\u200f\u2060-\u206f\u{1d173}-\u{1d17a}]/u.test(
            character,
        ) ||
        invisibleEdges.has(character.codePointAt(0) ?? -1)
    );
}

export function trimAnswer(value: string) {
    const characters = Array.from(value);
    let start = 0;
    let end = characters.length;
    while (start < end && isTrimmedEdge(characters[start])) start++;
    while (end > start && isTrimmedEdge(characters[end - 1])) end--;
    return characters.slice(start, end).join('');
}
