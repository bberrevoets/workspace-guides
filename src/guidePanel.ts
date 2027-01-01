/**
 * A guide in a VS Code tab: the page in a webview, its answers in a text file next to the guide.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import {
    answersPathFor,
    loadAnswers,
    parseAnswers,
    Progress,
    sameProgress,
    sameStorage,
    sanitizeProgress,
    sanitizeStorage,
    saveAnswers,
    StorageMap,
} from './core/answers';
import { extractTitle, keysUsedByGuide, prepareGuideHtml } from './core/html';
import { classifyLink } from './core/links';

export const GUIDE_VIEW_TYPE = 'workspaceGuides.guide';

/** VS Code's own Markdown preview as an editor: unlike the command `markdown.showPreview` it can be told where to open. */
const MARKDOWN_PREVIEW_EDITOR = 'vscode.markdown.preview.editor';

const WRITE_DELAY_MS = 400;
const RELOAD_DELAY_MS = 250;

/** One key per file, whatever the spelling of the path: Windows paths do not care about upper and lower case. */
function panelKey(fsPath: string): string {
    const normal = path.normalize(fsPath);
    return process.platform === 'win32' ? normal.toLowerCase() : normal;
}

function webviewOptions(guidePath: string): vscode.WebviewOptions {
    const roots = (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri);
    roots.push(vscode.Uri.file(path.dirname(guidePath)));
    return { enableScripts: true, localResourceRoots: roots };
}

export class GuidePanels implements vscode.Disposable {
    private readonly panels = new Map<string, GuidePanel>();
    private readonly changed = new vscode.EventEmitter<void>();
    private bridgeSource: string | undefined;

    /** Fires when an answers file was written or removed, or a guide tab opened or closed. */
    readonly onDidChange = this.changed.event;

    constructor(private readonly context: vscode.ExtensionContext) {}

    /**
     * Shows the guide, in its existing tab when it has one.
     * @param column The editor group for a new tab; the group that has the focus when left out.
     */
    open(guidePath: string, fragment = '', column: vscode.ViewColumn = vscode.ViewColumn.Active): GuidePanel {
        const existing = this.panels.get(panelKey(guidePath));
        if (existing) {
            existing.reveal(fragment);
            return existing;
        }
        const panel = vscode.window.createWebviewPanel(
            GUIDE_VIEW_TYPE,
            path.basename(guidePath),
            { viewColumn: column },
            { ...webviewOptions(guidePath), enableFindWidget: true, retainContextWhenHidden: true },
        );
        return this.adopt(panel, guidePath, fragment);
    }

    /** Puts a guide back in the tab VS Code kept for it over a restart. */
    revive(panel: vscode.WebviewPanel, state: unknown): void {
        const guidePath = typeof (state as { guide?: unknown })?.guide === 'string' ? (state as { guide: string }).guide : undefined;
        if (!guidePath || !fs.existsSync(guidePath) || this.panels.has(panelKey(guidePath))) {
            panel.dispose();
            return;
        }
        panel.webview.options = webviewOptions(guidePath);
        this.adopt(panel, guidePath, '');
    }

    /** The guide in the tab that has the focus. */
    active(): GuidePanel | undefined {
        for (const guide of this.panels.values()) {
            if (guide.isActive) {
                return guide;
            }
        }
        return undefined;
    }

    /** The paths of the guides that are open in a tab. */
    openGuides(): string[] {
        return [...this.panels.values()].map((guide) => guide.guidePath);
    }

    /** Writes every answer that is still waiting to be written. */
    flush(): void {
        for (const guide of this.panels.values()) {
            guide.flush();
        }
    }

    dispose(): void {
        for (const guide of [...this.panels.values()]) {
            guide.dispose();
        }
        this.changed.dispose();
    }

    private adopt(panel: vscode.WebviewPanel, guidePath: string, fragment: string): GuidePanel {
        const key = panelKey(guidePath);
        const guide = new GuidePanel(panel, guidePath, fragment, {
            bridge: () => this.bridge(),
            openGuide: (target, targetFragment, column) => this.open(target, targetFragment, column),
            changed: () => this.changed.fire(),
            closed: () => {
                this.panels.delete(key);
                this.changed.fire();
            },
        });
        this.panels.set(key, guide);
        this.changed.fire();
        return guide;
    }

    private bridge(): string {
        // Read once; in development a new build needs a window reload anyway.
        this.bridgeSource ??= fs.readFileSync(path.join(this.context.extensionPath, 'media', 'bridge.js'), 'utf8');
        return this.bridgeSource;
    }
}

interface PanelHost {
    bridge(): string;
    openGuide(guidePath: string, fragment: string, column: vscode.ViewColumn): void;
    changed(): void;
    closed(): void;
}

export class GuidePanel implements vscode.Disposable {
    private storage: StorageMap = {};
    /** The guide's tick boxes as the page last counted them; `undefined`: the page has none, or has not said yet. */
    private progress: Progress | undefined;
    /** The answers file's text as this tab last read or wrote it; `undefined`: no file. */
    private textOnDisk: string | undefined;
    private writeTimer: NodeJS.Timeout | undefined;
    private reloadTimer: NodeJS.Timeout | undefined;
    private reloadCount = 0;
    private pendingFragment: string;
    private disposed = false;
    private readonly subscriptions: vscode.Disposable[] = [];

    constructor(
        private readonly panel: vscode.WebviewPanel,
        readonly guidePath: string,
        fragment: string,
        private readonly host: PanelHost,
    ) {
        this.pendingFragment = fragment;
        this.subscriptions.push(
            panel.onDidDispose(() => this.dispose()),
            panel.webview.onDidReceiveMessage((message) => this.receive(message)),
            this.watch(guidePath, () => this.scheduleReload()),
            this.watch(answersPathFor(guidePath), () => this.answersFileChanged()),
        );
        this.render();
    }

    get isActive(): boolean {
        return this.panel.active;
    }

    reveal(fragment = ''): void {
        this.panel.reveal(undefined, false);
        if (fragment) {
            void this.panel.webview.postMessage({ t: 'scrollTo', id: fragment });
        }
    }

    /** Reads the guide and its answers again and shows them. */
    reload(): void {
        this.flush();
        this.reloadCount += 1;
        this.render();
    }

    /** Writes answers that are waiting now, instead of after the usual short delay. */
    flush(): void {
        if (this.writeTimer) {
            clearTimeout(this.writeTimer);
            this.writeTimer = undefined;
            this.write();
        }
    }

    /**
     * Takes over what a browser had stored for this guide. `imported` is the browser's whole storage; only the keys
     * the guide's own source mentions are used. Returns those keys.
     */
    importStorage(imported: StorageMap): string[] {
        let html: string;
        try {
            html = fs.readFileSync(this.guidePath, 'utf8');
        } catch {
            return [];
        }
        const keys = keysUsedByGuide(html, Object.keys(imported));
        if (keys.length === 0) {
            return [];
        }
        this.flush();
        const merged = { ...this.storage };
        for (const key of keys) {
            merged[key] = imported[key];
        }
        this.storage = merged;
        this.write();
        this.reloadCount += 1;
        this.render();
        return keys;
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.flush();
        this.disposed = true;
        if (this.reloadTimer) {
            clearTimeout(this.reloadTimer);
        }
        for (const subscription of this.subscriptions) {
            subscription.dispose();
        }
        this.panel.dispose();
        this.host.closed();
    }

    private watch(file: string, changed: () => void): vscode.Disposable {
        const pattern = new vscode.RelativePattern(vscode.Uri.file(path.dirname(file)), path.basename(file));
        const watcher = vscode.workspace.createFileSystemWatcher(pattern);
        return vscode.Disposable.from(watcher, watcher.onDidChange(changed), watcher.onDidCreate(changed), watcher.onDidDelete(changed));
    }

    private render(): void {
        if (this.disposed) {
            return;
        }
        let html: string;
        try {
            html = fs.readFileSync(this.guidePath, 'utf8');
        } catch (error) {
            // The one page of the extension's own: in the Berrevoets Systems colours, light and dark.
            this.panel.webview.html = `<!doctype html><meta charset="utf-8"><style>
                body { font-family: "Segoe UI", Arial, sans-serif; padding: 32px; background: #F6F4EF; color: #1E2328; }
                h2 { color: #9C4F1F; } code { font-family: Consolas, monospace; }
                @media (prefers-color-scheme: dark) { body { background: #16191D; color: #EDE8DE; } h2 { color: #E3A172; } }
                </style><body><h2>This guide cannot be read</h2><p><code>${escapeHtml(this.guidePath)}</code></p>
                <p>${escapeHtml((error as Error).message)}</p></body>`;
            return;
        }

        const loaded = loadAnswers(this.guidePath);
        if (loaded.error) {
            void vscode.window.showWarningMessage(
                `Workspace Guides: the answers file ${path.basename(answersPathFor(this.guidePath))} cannot be used: ${loaded.error}. ` +
                    'The guide starts empty; the file is replaced as soon as you change an answer.',
            );
        }
        this.storage = loaded.storage;
        this.progress = loaded.progress;
        this.textOnDisk = loaded.text;

        this.panel.title = extractTitle(html) ?? path.basename(this.guidePath);
        const folder = vscode.Uri.file(path.dirname(this.guidePath));
        this.panel.webview.html = prepareGuideHtml(html, {
            baseHref: this.panel.webview.asWebviewUri(folder).toString().replace(/\/?$/, '/'),
            cspSource: this.panel.webview.cspSource,
            bridgeSource: this.host.bridge(),
            storage: this.storage,
            meta: { guide: this.guidePath },
            reloadCount: this.reloadCount,
        });
    }

    private scheduleReload(): void {
        if (this.reloadTimer) {
            clearTimeout(this.reloadTimer);
        }
        // An editor that saves a file touches it more than once: wait until it is quiet.
        this.reloadTimer = setTimeout(() => {
            this.reloadTimer = undefined;
            this.reload();
        }, RELOAD_DELAY_MS);
    }

    /** The answers file changed on disk: by this tab (nothing to do), or by git, a person or another program. */
    private answersFileChanged(): void {
        if (this.disposed || this.writeTimer) {
            // With a write of our own waiting, what is in this tab is newer and is about to overwrite the file.
            return;
        }
        let text: string | undefined;
        try {
            text = fs.readFileSync(answersPathFor(this.guidePath), 'utf8');
        } catch {
            text = undefined;
        }
        if (text === this.textOnDisk) {
            return;
        }
        if (text !== undefined) {
            try {
                if (sameStorage(parseAnswers(text), this.storage)) {
                    this.textOnDisk = text;
                    return;
                }
            } catch {
                // render() reports an unusable file
            }
        }
        this.scheduleReload();
    }

    /** Writes the answers file after a short delay, so a burst of changes gives one write. */
    private writeSoon(): void {
        if (this.writeTimer) {
            clearTimeout(this.writeTimer);
        }
        this.writeTimer = setTimeout(() => {
            this.writeTimer = undefined;
            this.write();
        }, WRITE_DELAY_MS);
    }

    private write(): void {
        try {
            this.textOnDisk = saveAnswers(this.guidePath, this.storage, this.progress);
            this.host.changed();
        } catch (error) {
            void vscode.window.showErrorMessage(
                `Workspace Guides: the answers of ${path.basename(this.guidePath)} could not be saved: ${(error as Error).message}`,
            );
        }
    }

    private receive(message: unknown): void {
        if (message === null || typeof message !== 'object') {
            return;
        }
        const m = message as { t?: unknown; data?: unknown; href?: unknown; text?: unknown; id?: unknown };
        switch (m.t) {
            case 'storage': {
                const next = sanitizeStorage(m.data);
                if (sameStorage(next, this.storage)) {
                    return;
                }
                this.storage = next;
                this.writeSoon();
                return;
            }
            case 'progress': {
                // The page counted its tick boxes. The count goes into the answers file, for the Guides list.
                const next = sanitizeProgress(message);
                if (sameProgress(next, this.progress)) {
                    return;
                }
                this.progress = next;
                // A count alone makes no file: a guide that stores nothing has no answers file.
                if (Object.keys(this.storage).length > 0) {
                    this.writeSoon();
                }
                return;
            }
            case 'open':
                if (typeof m.href === 'string') {
                    void this.openLink(m.href);
                }
                return;
            case 'clipWrite':
                void vscode.env.clipboard.writeText(typeof m.text === 'string' ? m.text : '').then(
                    () => this.answer(m.id, true),
                    () => this.answer(m.id, false),
                );
                return;
            case 'clipRead':
                void vscode.env.clipboard.readText().then(
                    (text) => this.answer(m.id, text),
                    () => this.answer(m.id, ''),
                );
                return;
            case 'ready':
                if (this.pendingFragment) {
                    void this.panel.webview.postMessage({ t: 'scrollTo', id: this.pendingFragment });
                    this.pendingFragment = '';
                }
                return;
            case 'problem':
                if (typeof m.text === 'string') {
                    void vscode.window.showWarningMessage(`Workspace Guides: ${m.text}`);
                }
                return;
        }
    }

    private answer(id: unknown, value: unknown): void {
        if (!this.disposed) {
            void this.panel.webview.postMessage({ t: 'answer', id, value });
        }
    }

    private async openLink(href: string): Promise<void> {
        const root = vscode.workspace.getWorkspaceFolder(vscode.Uri.file(this.guidePath))?.uri.fsPath;
        const target = classifyLink(href, this.guidePath, root);
        switch (target.kind) {
            case 'external':
                await vscode.env.openExternal(vscode.Uri.parse(target.url, true));
                return;
            case 'anchor':
                await this.panel.webview.postMessage({ t: 'scrollTo', id: target.fragment });
                return;
            case 'ignored':
                return;
        }
        if (!fs.existsSync(target.fsPath)) {
            void vscode.window.showWarningMessage(`Workspace Guides: the link points to a file that is not there: ${target.fsPath}`);
            return;
        }
        // What a link opens goes into the editor group the guide itself is in, as a tab next to it.
        const column = this.panel.viewColumn ?? vscode.ViewColumn.Active;
        const uri = vscode.Uri.file(target.fsPath);
        if (target.kind === 'markdown') {
            await openMarkdownPreview(uri, target.fragment, column);
        } else if (target.kind === 'guide') {
            this.host.openGuide(target.fsPath, target.fragment, column);
        } else {
            await vscode.commands.executeCommand('vscode.open', uri, { viewColumn: column });
        }
    }
}

/**
 * Shows a Markdown file as preview in the given editor group, at the heading named in `fragment`.
 *
 * Not with the command `markdown.showPreview`: that one opens in the group of the last text editor, or in the first
 * group when there is none, whatever group the guide is in. The preview editor takes the heading from the fragment
 * of the address it is opened with.
 */
async function openMarkdownPreview(uri: vscode.Uri, fragment: string, column: vscode.ViewColumn): Promise<void> {
    const target = fragment ? uri.with({ fragment }) : uri;
    // A tab we opened before for this file at some heading would only come to the front, where the reader left it.
    // Close it, so the preview opens again and jumps to the heading of this link.
    const key = panelKey(uri.fsPath);
    const earlier = vscode.window.tabGroups.all
        .flatMap((group) => group.tabs)
        .filter(
            (tab) =>
                tab.input instanceof vscode.TabInputCustom &&
                tab.input.viewType === MARKDOWN_PREVIEW_EDITOR &&
                tab.input.uri.scheme === 'file' &&
                tab.input.uri.fragment !== '' &&
                panelKey(tab.input.uri.fsPath) === key,
        );
    try {
        if (earlier.length > 0) {
            await vscode.window.tabGroups.close(earlier, true);
        }
        await vscode.commands.executeCommand('vscode.openWith', target, MARKDOWN_PREVIEW_EDITOR, column);
    } catch {
        // No preview editor: VS Code's Markdown extension is switched off. Then `markdown.showPreview` is gone too,
        // and it would pick a group of its own anyway. The file as text, in the guide's group, always works.
        await vscode.commands.executeCommand('vscode.open', uri, { viewColumn: column });
        void vscode.window.showInformationMessage(
            `Workspace Guides: the Markdown preview is not available, so ${path.basename(uri.fsPath)} is shown as text. ` +
                "It needs VS Code's built-in extension Markdown Language Features.",
        );
    }
}

function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
