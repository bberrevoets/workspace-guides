/**
 * The "Guides" list in the Explorer side bar: every guide of the workspace, by its title.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { answersPathFor, describeProgress, guideState, loadAnswers, Progress } from './core/answers';
import { globToRegExp } from './core/glob';
import { extractTitle } from './core/html';

export interface GuideEntry {
    uri: vscode.Uri;
    title: string;
    /** The guide's path inside its workspace folder, with forward slashes. */
    relativePath: string;
    hasAnswers: boolean;
    /** The guide's tick boxes, as its page counted them when it was last open; from the answers file. */
    progress?: Progress;
}

/** The title is near the top of the file: read the first part only, guides can be large. */
function readTitle(fsPath: string): string | undefined {
    let handle: number | undefined;
    try {
        handle = fs.openSync(fsPath, 'r');
        const buffer = Buffer.alloc(16 * 1024);
        const read = fs.readSync(handle, buffer, 0, buffer.length, 0);
        return extractTitle(buffer.toString('utf8', 0, read));
    } catch {
        return undefined;
    } finally {
        if (handle !== undefined) {
            fs.closeSync(handle);
        }
    }
}

const DEFAULT_INCLUDE = '**/docs/guides/**/*.{html,htm}';
/** Every HTML file, in every spelling of the ending: `.html`, `.HTM`, `.hTmL`. */
const ALL_HTML = '**/*.{[hH][tT][mM],[hH][tT][mM][lL]}';

/** Every guide in the workspace, sorted by title. */
export async function findGuides(): Promise<GuideEntry[]> {
    const entries: GuideEntry[] = [];
    for (const folder of vscode.workspace.workspaceFolders ?? []) {
        const settings = vscode.workspace.getConfiguration('workspaceGuides', folder.uri);
        const include = globToRegExp(settings.get<string>('include') || DEFAULT_INCLUDE);
        const excludeSetting = settings.get<string>('exclude') || undefined;
        const exclude = excludeSetting ? globToRegExp(excludeSetting) : undefined;
        // VS Code's file search takes the case of a pattern literally (`docs/guides` does not find `Docs/guides`),
        // so it only collects the HTML files here; which of them are guides is decided without looking at case.
        // No limit on this search: a limit would count the HTML files that are not guides, and in a large project
        // the guides could fall outside it.
        const found = await vscode.workspace.findFiles(
            new vscode.RelativePattern(folder, ALL_HTML),
            excludeSetting ? new vscode.RelativePattern(folder, excludeSetting) : undefined,
        );
        for (const uri of found) {
            const relativePath = path.relative(folder.uri.fsPath, uri.fsPath).split(path.sep).join('/');
            if (!include.test(relativePath) || exclude?.test(relativePath)) {
                continue;
            }
            const hasAnswers = fs.existsSync(answersPathFor(uri.fsPath));
            const progress = hasAnswers ? loadAnswers(uri.fsPath).progress : undefined;
            entries.push({
                uri,
                title: readTitle(uri.fsPath) ?? path.basename(uri.fsPath),
                relativePath,
                hasAnswers,
                ...(progress ? { progress } : {}),
            });
        }
    }
    return entries.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
}

export class GuideTree implements vscode.TreeDataProvider<GuideEntry>, vscode.Disposable {
    private readonly changed = new vscode.EventEmitter<void>();
    private readonly subscriptions: vscode.Disposable[] = [];
    private refreshTimer: NodeJS.Timeout | undefined;

    readonly onDidChangeTreeData = this.changed.event;

    constructor() {
        // Any HTML file that comes, goes or changes (its title) can change the list.
        const watcher = vscode.workspace.createFileSystemWatcher('**/*.{html,htm}');
        this.subscriptions.push(
            watcher,
            watcher.onDidCreate(() => this.refreshSoon()),
            watcher.onDidDelete(() => this.refreshSoon()),
            watcher.onDidChange(() => this.refreshSoon()),
            vscode.workspace.onDidChangeWorkspaceFolders(() => this.refresh()),
            vscode.workspace.onDidChangeConfiguration((event) => {
                if (event.affectsConfiguration('workspaceGuides')) {
                    this.refresh();
                }
            }),
        );
    }

    refresh(): void {
        this.changed.fire();
    }

    refreshSoon(): void {
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
        }
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = undefined;
            this.refresh();
        }, 500);
    }

    getTreeItem(entry: GuideEntry): vscode.TreeItem {
        const item = new vscode.TreeItem(entry.title, vscode.TreeItemCollapsibleState.None);
        const folder = path.posix.dirname(entry.relativePath);
        const state = guideState(entry.hasAnswers, entry.progress);
        item.description = state ? `${folder} · ${state}` : folder;
        item.tooltip = entry.hasAnswers
            ? `${entry.relativePath}\nAnswers: ${path.basename(answersPathFor(entry.uri.fsPath))}` +
              (entry.progress ? `\n${describeProgress(entry.progress)}, counted when the guide was last open` : '')
            : entry.relativePath;
        const complete = entry.progress !== undefined && entry.progress.done === entry.progress.total;
        item.iconPath = new vscode.ThemeIcon(complete ? 'pass' : entry.hasAnswers ? 'checklist' : 'book');
        item.contextValue = 'guide';
        item.resourceUri = entry.uri;
        item.command = { command: 'workspaceGuides.openFile', title: 'Open as Guide', arguments: [entry.uri] };
        return item;
    }

    getChildren(entry?: GuideEntry): Promise<GuideEntry[]> {
        return entry ? Promise.resolve([]) : findGuides();
    }

    dispose(): void {
        if (this.refreshTimer) {
            clearTimeout(this.refreshTimer);
        }
        for (const subscription of this.subscriptions) {
            subscription.dispose();
        }
        this.changed.dispose();
    }
}
