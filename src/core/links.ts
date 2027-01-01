/**
 * What a link in a guide points to, and so what has to happen on a click.
 *
 * No `vscode` import here: this file is tested with plain Node.
 */
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export type LinkTarget =
    /** A web address or mail link: for the system's browser or mail program. */
    | { kind: 'external'; url: string }
    /** A jump inside the guide itself. */
    | { kind: 'anchor'; fragment: string }
    /** A file on disk. `markdown` opens as preview, `guide` (HTML) as a guide, `file` in an editor. */
    | { kind: 'markdown' | 'guide' | 'file'; fsPath: string; fragment: string }
    /** Not followed: `javascript:`, `data:` and other schemes a guide has no business opening. */
    | { kind: 'ignored'; reason: string };

const EXTERNAL_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);
const MARKDOWN_EXTENSIONS = new Set(['.md', '.markdown', '.mdown', '.mkd']);
const GUIDE_EXTENSIONS = new Set(['.html', '.htm']);

function decode(text: string): string {
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
}

function fileTarget(fsPath: string, fragment: string): LinkTarget {
    const extension = path.extname(fsPath).toLowerCase();
    const kind = MARKDOWN_EXTENSIONS.has(extension) ? 'markdown' : GUIDE_EXTENSIONS.has(extension) ? 'guide' : 'file';
    return { kind, fsPath, fragment };
}

/**
 * @param href The link as written in the page (`../README.md#setup`), not resolved by the browser.
 * @param guideFsPath The guide the link is in.
 * @param rootFsPath The folder a link that starts with `/` counts from: the guide's workspace folder.
 */
export function classifyLink(href: string, guideFsPath: string, rootFsPath?: string): LinkTarget {
    const link = href.trim();
    if (link === '') {
        return { kind: 'ignored', reason: 'empty link' };
    }
    if (link.startsWith('#')) {
        return { kind: 'anchor', fragment: decode(link.slice(1)) };
    }

    // A scheme is at least two characters: `c:\docs` is a Windows path, not a link of scheme "c".
    const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]+):/.exec(link)?.[1].toLowerCase();
    if (scheme !== undefined) {
        if (EXTERNAL_SCHEMES.has(scheme)) {
            return { kind: 'external', url: link };
        }
        if (scheme === 'file') {
            try {
                const url = new URL(link);
                const fragment = decode(url.hash.slice(1));
                url.hash = '';
                url.search = '';
                return fileTarget(fileURLToPath(url), fragment);
            } catch {
                return { kind: 'ignored', reason: 'not a usable file link' };
            }
        }
        return { kind: 'ignored', reason: `links of type "${scheme}:" are not followed` };
    }

    const hashAt = link.indexOf('#');
    const fragment = hashAt === -1 ? '' : decode(link.slice(hashAt + 1));
    let target = hashAt === -1 ? link : link.slice(0, hashAt);
    const queryAt = target.indexOf('?');
    if (queryAt !== -1) {
        target = target.slice(0, queryAt);
    }
    target = decode(target);
    if (target === '') {
        return { kind: 'anchor', fragment };
    }

    const guideDir = path.dirname(guideFsPath);
    let fsPath: string;
    if (/^[a-zA-Z]:[\\/]/.test(target)) {
        fsPath = path.normalize(target);
    } else if (target.startsWith('/') || target.startsWith('\\')) {
        fsPath = path.join(rootFsPath ?? guideDir, target);
    } else {
        fsPath = path.resolve(guideDir, target);
    }
    return fileTarget(fsPath, fragment);
}
