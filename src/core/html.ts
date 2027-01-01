/**
 * Turns a guide's HTML into what the webview shows: the same page, with a few lines added at the top of its head.
 *
 * No `vscode` import here: this file is tested with plain Node.
 */
import { StorageMap } from './answers';

/** The page's `<title>`, or `undefined` when it has none. */
export function extractTitle(html: string): string | undefined {
    const match = /<title[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
    if (!match) {
        return undefined;
    }
    const title = match[1]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return title === '' ? undefined : title;
}

/** JSON that is safe inside a `<script>` element: it can never close the element or break the script. */
export function jsonForScript(value: unknown): string {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

function attribute(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** What a guide may load. Its own files and the web, scripts and styles written in the page included. */
export function contentSecurityPolicy(cspSource: string): string {
    return [
        `default-src 'none'`,
        `script-src ${cspSource} https: 'unsafe-inline'`,
        `style-src ${cspSource} https: 'unsafe-inline'`,
        `img-src ${cspSource} https: data: blob:`,
        `media-src ${cspSource} https: data: blob:`,
        `font-src ${cspSource} https: data:`,
        `connect-src ${cspSource} https:`,
        `frame-src https:`,
    ].join('; ');
}

export interface PrepareOptions {
    /** The guide's folder as the webview sees it, ending in `/`: relative pictures and styles load from there. */
    baseHref: string;
    /** `webview.cspSource`. */
    cspSource: string;
    /** The text of `media/bridge.js`. */
    bridgeSource: string;
    /** What the guide has stored so far. */
    storage: StorageMap;
    /** Facts the bridge needs; `guide` is the guide's path, kept in the tab's state to reopen it after a restart. */
    meta: { guide: string };
    /** Changes on every forced reload, so the webview sees new content even when the guide itself did not change. */
    reloadCount?: number;
}

export const BRIDGE_DATA_PLACEHOLDER = '__WG_DATA__';

/** The bridge script with its start data filled in. */
export function fillBridge(bridgeSource: string, storage: StorageMap, meta: { guide: string }): string {
    const data = jsonForScript({ storage, meta });
    // A function as replacement: a "$" in the data must not be read as a replace pattern.
    return bridgeSource.replace(BRIDGE_DATA_PLACEHOLDER, () => data);
}

export function prepareGuideHtml(html: string, options: PrepareOptions): string {
    const injected =
        `<meta charset="utf-8">` +
        `<meta http-equiv="Content-Security-Policy" content="${attribute(contentSecurityPolicy(options.cspSource))}">` +
        `<base href="${attribute(options.baseHref)}">` +
        `<script>${fillBridge(options.bridgeSource, options.storage, options.meta)}</script>` +
        (options.reloadCount ? `<!-- reload ${options.reloadCount} -->` : '');

    const head = /<head(\s[^>]*)?>/i.exec(html);
    if (head) {
        const at = head.index + head[0].length;
        return html.slice(0, at) + injected + html.slice(at);
    }
    const root = /<html(\s[^>]*)?>/i.exec(html);
    if (root) {
        const at = root.index + root[0].length;
        return html.slice(0, at) + `<head>${injected}</head>` + html.slice(at);
    }
    return `<head>${injected}</head>` + html;
}

/** The keys of `candidates` that the guide's own source mentions: those are the guide's, the rest another page's. */
export function keysUsedByGuide(html: string, candidates: string[]): string[] {
    return candidates.filter((key) => key !== '' && html.includes(key));
}
