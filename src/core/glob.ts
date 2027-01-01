/**
 * Glob patterns, matched without looking at upper and lower case.
 *
 * VS Code's own file search takes the case of a pattern literally, on Windows too: `docs/guides` does not find a folder
 * `Docs/guides`. A guide folder is the same folder however it is spelled, so the extension matches the pattern itself.
 *
 * Supported: `**` (any number of folders, also none), `*` and `?` (inside one name), `{a,b}` and `[abc]`.
 * No `vscode` import here: this file is tested with plain Node.
 */

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** The end of the `{...}` group that opens at `open`, or -1 when it never closes. */
function closingBrace(glob: string, open: number): number {
    let depth = 0;
    for (let i = open; i < glob.length; i++) {
        if (glob[i] === '{') {
            depth++;
        } else if (glob[i] === '}' && --depth === 0) {
            return i;
        }
    }
    return -1;
}

/** The parts of `a,b{c,d},e`, split at the commas that are not inside a nested group. */
function alternatives(body: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < body.length; i++) {
        const c = body[i];
        if (c === '{') {
            depth++;
        } else if (c === '}') {
            depth--;
        } else if (c === ',' && depth === 0) {
            parts.push(body.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(body.slice(start));
    return parts;
}

function convert(glob: string): string {
    let out = '';
    let i = 0;
    while (i < glob.length) {
        const c = glob[i];
        if (c === '*' && glob[i + 1] === '*') {
            const startsName = i === 0 || glob[i - 1] === '/';
            if (startsName && glob[i + 2] === '/') {
                out += '(?:[^/]+/)*'; // `**/`: any number of folders, also none
                i += 3;
            } else {
                out += '.*';
                i += 2;
            }
        } else if (c === '*') {
            out += '[^/]*';
            i++;
        } else if (c === '?') {
            out += '[^/]';
            i++;
        } else if (c === '{' && closingBrace(glob, i) !== -1) {
            const close = closingBrace(glob, i);
            out += `(?:${alternatives(glob.slice(i + 1, close)).map(convert).join('|')})`;
            i = close + 1;
        } else if (c === '[' && glob.indexOf(']', i + 2) !== -1) {
            const close = glob.indexOf(']', i + 2);
            let body = glob.slice(i + 1, close);
            const negated = body.startsWith('!') || body.startsWith('^');
            if (negated) {
                body = body.slice(1);
            }
            out += `(?!/)[${negated ? '^' : ''}${body.replace(/[\\\]^]/g, '\\$&')}]`;
            i = close + 1;
        } else {
            out += escapeRegExp(c);
            i++;
        }
    }
    return out;
}

/**
 * A pattern as a regular expression for a path relative to the workspace folder, with forward slashes.
 * A pattern without a slash (`*.html`) counts for the file name in any folder.
 */
export function globToRegExp(glob: string): RegExp {
    let pattern = glob.trim().replace(/\\/g, '/').replace(/^\.?\/+/, '');
    if (!pattern.includes('/')) {
        pattern = `**/${pattern}`;
    }
    return new RegExp(`^${convert(pattern)}$`, 'i');
}

/** True when the path (relative, forward slashes) fits the pattern, whatever its upper and lower case. */
export function matchesGlob(relativePath: string, glob: string): boolean {
    return globToRegExp(glob).test(relativePath.replace(/\\/g, '/'));
}
