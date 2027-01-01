import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import {
    answersPathFor,
    describeProgress,
    guideState,
    loadAnswers,
    parseAnswers,
    parseAnswersFile,
    sameProgress,
    sameStorage,
    sanitizeProgress,
    sanitizeStorage,
    saveAnswers,
    serializeAnswers,
} from '../../core/answers';

test('the answers file sits next to the guide', () => {
    assert.equal(answersPathFor(path.join('docs', 'guides', 'check.html')), path.join('docs', 'guides', 'check.answers.json'));
    assert.equal(answersPathFor(path.join('a.b', 'my.guide.htm')), path.join('a.b', 'my.guide.answers.json'));
});

test('a JSON value is written as readable JSON and read back as the exact string', () => {
    const value = JSON.stringify({ ticks: { 'OP-01': '2027-01-01' }, notes: {}, extra: 'a "quoted" word' });
    const text = serializeAnswers('check.html', { state: value });
    const file = JSON.parse(text);
    assert.equal(file.format, 1);
    assert.equal(file.guide, 'check.html');
    assert.deepEqual(file.storage.state.ticks, { 'OP-01': '2027-01-01' });
    assert.equal(parseAnswers(text).state, value);
    assert.ok(text.endsWith('\n'));
});

test('values that are not compact JSON objects stay strings, unchanged', () => {
    const values = {
        plain: 'hello',
        number: '12',
        bool: 'true',
        spaced: '{ "a": 1 }',
        broken: '{not json',
        reordered: '{"b":1,"2":2}',
        empty: '',
        nothing: 'null',
        array: '[1,2,3]',
    };
    const text = serializeAnswers('g.html', values);
    const file = JSON.parse(text);
    assert.equal(file.storage.spaced, '{ "a": 1 }');
    assert.equal(file.storage.number, '12');
    assert.deepEqual(file.storage.array, [1, 2, 3]);
    assert.deepEqual(parseAnswers(text), values);
});

test('keys are sorted, so the same answers give the same file', () => {
    const a = serializeAnswers('g.html', { zebra: '1', alpha: '2' });
    const b = serializeAnswers('g.html', { alpha: '2', zebra: '1' });
    assert.equal(a, b);
    assert.ok(a.indexOf('alpha') < a.indexOf('zebra'));
});

test('a key named __proto__ is data, not a prototype', () => {
    const storage = Object.fromEntries([['__proto__', '{"x":1}']]);
    const back = parseAnswers(serializeAnswers('g.html', storage));
    assert.deepEqual(Object.keys(back), ['__proto__']);
    assert.equal(back['__proto__'], '{"x":1}');
    assert.equal(({} as Record<string, unknown>).x, undefined);
});

test('a file typed by hand: numbers and booleans become strings, null is skipped', () => {
    const back = parseAnswers('{"format":1,"storage":{"count":3,"done":true,"gone":null,"name":"x"}}');
    assert.deepEqual(back, { count: '3', done: 'true', name: 'x' });
});

test('an unusable file says why', () => {
    assert.throws(() => parseAnswers('{oops'), /not valid JSON/);
    assert.throws(() => parseAnswers('[1]'), /JSON object/);
    assert.throws(() => parseAnswers('{"format":99,"storage":{}}'), /newer version/);
    assert.throws(() => parseAnswers('{"storage":[]}'), /"storage"/);
    assert.deepEqual(parseAnswers('{"format":1}'), {});
});

test('save, load and remove on disk', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-answers-'));
    try {
        const guide = path.join(dir, 'check.html');
        assert.deepEqual(loadAnswers(guide), { storage: {}, text: undefined });

        const written = saveAnswers(guide, { state: '{"a":1}' });
        assert.equal(fs.readFileSync(path.join(dir, 'check.answers.json'), 'utf8'), written);
        const loaded = loadAnswers(guide);
        assert.deepEqual(loaded.storage, { state: '{"a":1}' });
        assert.equal(loaded.text, written);

        assert.equal(saveAnswers(guide, {}), undefined);
        assert.equal(fs.existsSync(path.join(dir, 'check.answers.json')), false);

        fs.writeFileSync(path.join(dir, 'check.answers.json'), 'not json');
        const bad = loadAnswers(guide);
        assert.deepEqual(bad.storage, {});
        assert.match(bad.error ?? '', /not valid JSON/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('comparing and cleaning storage', () => {
    assert.ok(sameStorage({ a: '1', b: '2' }, { b: '2', a: '1' }));
    assert.ok(!sameStorage({ a: '1' }, { a: '2' }));
    assert.ok(!sameStorage({ a: '1' }, { a: '1', b: '2' }));
    assert.deepEqual(sanitizeStorage({ a: '1', b: 2, c: null, d: { x: 1 } }), { a: '1' });
    assert.deepEqual(sanitizeStorage('text'), {});
    assert.deepEqual(sanitizeStorage(null), {});
});

test('the count of tick boxes goes into the file and comes back', () => {
    const text = serializeAnswers('check.html', { state: '{"a":1}' }, { done: 6, total: 33 });
    const file = JSON.parse(text);
    assert.deepEqual(file.progress, { done: 6, total: 33 });
    assert.deepEqual(Object.keys(file), ['format', 'guide', 'progress', 'storage'], 'the count stands above the answers');
    assert.deepEqual(parseAnswersFile(text), { storage: { state: '{"a":1}' }, progress: { done: 6, total: 33 } });
    assert.deepEqual(parseAnswers(text), { state: '{"a":1}' });
});

test('a file without a count stays as it was, and reads without one', () => {
    const text = serializeAnswers('check.html', { state: 'x' });
    assert.ok(!text.includes('progress'));
    assert.deepEqual(parseAnswersFile(text), { storage: { state: 'x' } });
    assert.deepEqual(parseAnswersFile('{"format":1,"progress":{"done":1,"total":2}}'), { storage: {}, progress: { done: 1, total: 2 } });
});

test('only a sensible count is used', () => {
    assert.deepEqual(sanitizeProgress({ t: 'progress', done: 2, total: 5 }), { done: 2, total: 5 });
    assert.deepEqual(sanitizeProgress({ done: 0, total: 1 }), { done: 0, total: 1 });
    assert.equal(sanitizeProgress({ done: 0, total: 0 }), undefined, 'a page without tick boxes has no count');
    assert.equal(sanitizeProgress({ done: 6, total: 5 }), undefined);
    assert.equal(sanitizeProgress({ done: -1, total: 5 }), undefined);
    assert.equal(sanitizeProgress({ done: 1.5, total: 5 }), undefined);
    assert.equal(sanitizeProgress({ done: '1', total: '5' }), undefined);
    assert.equal(sanitizeProgress(null), undefined);
    assert.equal(sanitizeProgress('6 of 33'), undefined);
    assert.equal(parseAnswersFile('{"format":1,"progress":{"done":9,"total":3},"storage":{}}').progress, undefined);
});

test('the count in words, and what the list shows behind a guide', () => {
    assert.equal(describeProgress({ done: 6, total: 33 }), '6 of 33 ticked');
    assert.equal(describeProgress({ done: 0, total: 4 }), '0 of 4 ticked');
    assert.equal(describeProgress({ done: 4, total: 4 }), 'all 4 ticked');
    assert.equal(guideState(true, { done: 6, total: 33 }), '6 of 33 ticked');
    assert.equal(guideState(true), 'answers saved');
    assert.equal(guideState(false), undefined);
    assert.ok(sameProgress({ done: 1, total: 2 }, { done: 1, total: 2 }));
    assert.ok(sameProgress(undefined, undefined));
    assert.ok(!sameProgress({ done: 1, total: 2 }, undefined));
    assert.ok(!sameProgress({ done: 1, total: 2 }, { done: 2, total: 2 }));
});

test('the count is saved with the answers and read back from disk', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wg-progress-'));
    try {
        const guide = path.join(dir, 'check.html');
        saveAnswers(guide, { state: '{"a":1}' }, { done: 1, total: 3 });
        assert.deepEqual(loadAnswers(guide).progress, { done: 1, total: 3 });
        saveAnswers(guide, { state: '{"a":1}' });
        assert.equal(loadAnswers(guide).progress, undefined);
        assert.equal(saveAnswers(guide, {}, { done: 1, total: 3 }), undefined, 'a count alone makes no file');
        assert.equal(fs.existsSync(path.join(dir, 'check.answers.json')), false);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
