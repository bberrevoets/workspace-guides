/**
 * The answers file: what a guide stored (ticks, readings, notes), as a text file next to the guide.
 *
 * A guide stores its state with the browser's `localStorage`: a map of key to string. Most guides put one JSON string
 * in it. Written as it is, that would be one long escaped line, unreadable in a diff. So a value that is a JSON object
 * or array is written as real JSON, and every other value as the string it is. Reading turns it back into the exact
 * string the guide stored.
 *
 * No `vscode` import here: this file is tested with plain Node.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

/** What a guide stored: key to string, as `localStorage` holds it. */
export type StorageMap = Record<string, string>;

export const ANSWERS_FORMAT = 1;

/** `docs/guides/check.html` keeps its answers in `docs/guides/check.answers.json`. */
export function answersPathFor(guidePath: string): string {
    const base = path.basename(guidePath, path.extname(guidePath));
    return path.join(path.dirname(guidePath), `${base}.answers.json`);
}

/** A stored string as it goes into the file: real JSON where that loses nothing, else the string. */
function toFileValue(value: string): unknown {
    const first = value.charAt(0);
    if (first === '{' || first === '[') {
        try {
            const parsed: unknown = JSON.parse(value);
            // Only when writing it back gives the same string: the guide must get back exactly what it stored.
            if (parsed !== null && typeof parsed === 'object' && JSON.stringify(parsed) === value) {
                return parsed;
            }
        } catch {
            // not JSON: keep the string
        }
    }
    return value;
}

/** A value from the file as the string the guide gets. `undefined`: nothing usable (null). */
function fromFileValue(value: unknown): string | undefined {
    if (typeof value === 'string') {
        return value;
    }
    if (value === null || value === undefined) {
        return undefined;
    }
    // An object or array we wrote, or a number or boolean somebody typed by hand.
    return JSON.stringify(value);
}

/** The text of an answers file. Keys are sorted, so the same answers always give the same file. */
export function serializeAnswers(guideFileName: string, storage: StorageMap): string {
    const entries = Object.keys(storage)
        .sort()
        .map((key): [string, unknown] => [key, toFileValue(storage[key])]);
    const file = {
        format: ANSWERS_FORMAT,
        guide: guideFileName,
        storage: Object.fromEntries(entries),
    };
    return JSON.stringify(file, null, 2) + '\n';
}

/** Reads the text of an answers file. Throws with a readable message when the file is not usable. */
export function parseAnswers(text: string): StorageMap {
    let file: unknown;
    try {
        file = JSON.parse(text);
    } catch (error) {
        throw new Error(`it is not valid JSON (${(error as Error).message})`);
    }
    if (file === null || typeof file !== 'object' || Array.isArray(file)) {
        throw new Error('it does not hold a JSON object');
    }
    const record = file as Record<string, unknown>;
    if (typeof record.format === 'number' && record.format > ANSWERS_FORMAT) {
        throw new Error(`it has format ${record.format}, written by a newer version of Workspace Guides`);
    }
    const stored = record.storage;
    if (stored === undefined) {
        return {};
    }
    if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) {
        throw new Error('its "storage" is not a JSON object');
    }
    const entries: [string, string][] = [];
    for (const [key, value] of Object.entries(stored as Record<string, unknown>)) {
        const asString = fromFileValue(value);
        if (asString !== undefined) {
            entries.push([key, asString]);
        }
    }
    return Object.fromEntries(entries);
}

export interface LoadedAnswers {
    storage: StorageMap;
    /** The file's text as read; `undefined` when there is no file. */
    text: string | undefined;
    /** Set when the file is there but could not be used; `storage` is then empty. */
    error?: string;
}

export function loadAnswers(guidePath: string): LoadedAnswers {
    const file = answersPathFor(guidePath);
    let text: string;
    try {
        text = fs.readFileSync(file, 'utf8');
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return { storage: {}, text: undefined };
        }
        return { storage: {}, text: undefined, error: (error as Error).message };
    }
    try {
        return { storage: parseAnswers(text), text };
    } catch (error) {
        return { storage: {}, text, error: (error as Error).message };
    }
}

/**
 * Writes the answers next to the guide. A guide with nothing stored gets no file: an existing one is removed.
 * Returns the text now on disk, or `undefined` when there is no file.
 */
export function saveAnswers(guidePath: string, storage: StorageMap): string | undefined {
    const file = answersPathFor(guidePath);
    if (Object.keys(storage).length === 0) {
        fs.rmSync(file, { force: true });
        return undefined;
    }
    const text = serializeAnswers(path.basename(guidePath), storage);
    fs.writeFileSync(file, text, 'utf8');
    return text;
}

/** True when two maps hold the same keys and values. */
export function sameStorage(a: StorageMap, b: StorageMap): boolean {
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) {
        return false;
    }
    return keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && a[key] === b[key]);
}

/** Keeps only what is usable from a message of the page: string keys with string values. */
export function sanitizeStorage(data: unknown): StorageMap {
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        return {};
    }
    const entries = Object.entries(data as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
    );
    return Object.fromEntries(entries);
}
