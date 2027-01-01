/**
 * Workspace Guides: shows the HTML guides of a project in a VS Code tab and keeps their answers in text files.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { answersPathFor, guideState, sanitizeStorage } from './core/answers';
import { GUIDE_VIEW_TYPE, GuidePanels } from './guidePanel';
import { findGuides, GuideEntry, GuideTree } from './guideTree';

/** What other code (the tests) can ask the running extension. */
export interface WorkspaceGuidesApi {
    /** The paths of the guides that are open in a tab. */
    openGuides(): string[];
    /** Writes every answer that is still waiting to be written. */
    flush(): void;
    /** The guides the Guides view lists, as paths inside their workspace folder with forward slashes. */
    listGuides(): Promise<string[]>;
}

let panels: GuidePanels | undefined;

/** The file a command is about: a file in the Explorer, a row in the Guides list, or the active editor. */
function uriOf(argument: unknown): vscode.Uri | undefined {
    if (argument instanceof vscode.Uri) {
        return argument;
    }
    const entry = argument as Partial<GuideEntry> | undefined;
    if (entry?.uri instanceof vscode.Uri) {
        return entry.uri;
    }
    return vscode.window.activeTextEditor?.document.uri;
}

export function activate(context: vscode.ExtensionContext): WorkspaceGuidesApi {
    const guidePanels = new GuidePanels(context);
    panels = guidePanels;
    const tree = new GuideTree();

    /** The guide a command is about: the one given, else the one in the active tab. */
    const guidePathOf = (argument: unknown): string | undefined => {
        if (argument instanceof vscode.Uri) {
            return argument.fsPath;
        }
        const entry = argument as Partial<GuideEntry> | undefined;
        return entry?.uri instanceof vscode.Uri ? entry.uri.fsPath : guidePanels.active()?.guidePath;
    };

    context.subscriptions.push(
        guidePanels,
        tree,
        vscode.window.registerTreeDataProvider('workspaceGuides.guides', tree),
        guidePanels.onDidChange(() => tree.refreshSoon()),

        vscode.window.registerWebviewPanelSerializer(GUIDE_VIEW_TYPE, {
            deserializeWebviewPanel: (panel, state) => {
                guidePanels.revive(panel, state);
                return Promise.resolve();
            },
        }),

        vscode.commands.registerCommand('workspaceGuides.openFile', (argument?: unknown) => {
            const uri = uriOf(argument);
            if (!uri || uri.scheme !== 'file') {
                void vscode.window.showInformationMessage('Workspace Guides: choose an HTML file on disk to open as a guide.');
                return;
            }
            guidePanels.open(uri.fsPath);
        }),

        vscode.commands.registerCommand('workspaceGuides.open', async () => {
            const guides = await findGuides();
            type Choice = vscode.QuickPickItem & { guide?: GuideEntry };
            const browse: Choice = { label: '$(folder-opened) Choose an HTML file...', alwaysShow: true };
            const items: Choice[] = guides.map((guide) => ({
                label: guide.title,
                description: [guide.relativePath, guideState(guide.hasAnswers, guide.progress)].filter(Boolean).join(' · '),
                guide,
            }));
            const picked = await vscode.window.showQuickPick<Choice>([...items, browse], {
                placeHolder: guides.length > 0 ? 'Which guide do you want to open?' : 'No guides found in this workspace',
                matchOnDescription: true,
            });
            if (!picked) {
                return;
            }
            if (picked.guide) {
                guidePanels.open(picked.guide.uri.fsPath);
                return;
            }
            const chosen = await vscode.window.showOpenDialog({
                canSelectMany: false,
                filters: { 'HTML pages': ['html', 'htm'] },
                defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri,
                openLabel: 'Open as Guide',
            });
            if (chosen?.[0]) {
                guidePanels.open(chosen[0].fsPath);
            }
        }),

        vscode.commands.registerCommand('workspaceGuides.reload', () => {
            guidePanels.active()?.reload();
        }),

        vscode.commands.registerCommand('workspaceGuides.refresh', () => {
            tree.refresh();
        }),

        vscode.commands.registerCommand('workspaceGuides.openSource', async (argument?: unknown) => {
            const guidePath = guidePathOf(argument);
            if (guidePath) {
                await vscode.window.showTextDocument(vscode.Uri.file(guidePath));
            }
        }),

        vscode.commands.registerCommand('workspaceGuides.openAnswers', async (argument?: unknown) => {
            const guidePath = guidePathOf(argument);
            if (!guidePath) {
                return;
            }
            guidePanels.flush();
            const answers = answersPathFor(guidePath);
            if (!fs.existsSync(answers)) {
                void vscode.window.showInformationMessage(
                    `Workspace Guides: ${path.basename(guidePath)} has no answers yet. The file ${path.basename(answers)} appears with the first tick or answer.`,
                );
                return;
            }
            await vscode.window.showTextDocument(vscode.Uri.file(answers));
        }),

        vscode.commands.registerCommand('workspaceGuides.importBrowserStorage', async () => {
            const guide = guidePanels.active();
            if (!guide) {
                void vscode.window.showInformationMessage('Workspace Guides: open the guide first, then run this command in its tab.');
                return;
            }
            const howTo =
                'In the browser where you used the guide: open its developer tools (F12), go to Console, run ' +
                'copy(JSON.stringify(localStorage)) and then run this command again.';
            let imported: Record<string, string> = {};
            try {
                imported = sanitizeStorage(JSON.parse(await vscode.env.clipboard.readText()));
            } catch {
                // not JSON: handled as "nothing to import" below
            }
            if (Object.keys(imported).length === 0) {
                void vscode.window.showInformationMessage(`Workspace Guides: the clipboard holds no browser storage. ${howTo}`);
                return;
            }
            const name = path.basename(guide.guidePath);
            const go = await vscode.window.showWarningMessage(
                `Take over what the browser stored for ${name}?`,
                { modal: true, detail: 'Only what belongs to this guide is used. It replaces the same entries in the answers file.' },
                'Import',
            );
            if (go !== 'Import') {
                return;
            }
            const keys = guide.importStorage(imported);
            void vscode.window.showInformationMessage(
                keys.length > 0
                    ? `Workspace Guides: imported ${keys.length === 1 ? '1 entry' : `${keys.length} entries`} for ${name} (${keys.join(', ')}).`
                    : `Workspace Guides: nothing on the clipboard belongs to ${name}. ${howTo}`,
            );
        }),
    );

    return {
        openGuides: () => guidePanels.openGuides(),
        flush: () => guidePanels.flush(),
        listGuides: async () => (await findGuides()).map((guide) => guide.relativePath),
    };
}

export function deactivate(): void {
    // VS Code is closing: answers that were still waiting for their short delay are written now.
    panels?.flush();
    panels = undefined;
}
