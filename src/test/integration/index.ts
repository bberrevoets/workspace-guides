/**
 * Runs inside the test copy of VS Code: opens the sample guides in a real webview and checks what ends up on disk.
 * No test framework: a list of named checks, run in order (later ones build on earlier ones).
 */
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { WorkspaceGuidesApi } from '../../extension';

const TIMEOUT_MS = 20_000;

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Waits until `probe` gives a value; fails with `what` when it takes too long. */
async function waitFor<T>(what: string, probe: () => T | undefined | Promise<T | undefined>): Promise<T> {
    const end = Date.now() + TIMEOUT_MS;
    let lastError: unknown;
    while (Date.now() < end) {
        try {
            const value = await probe();
            if (value !== undefined) {
                return value;
            }
        } catch (error) {
            lastError = error;
        }
        await sleep(100);
    }
    throw new Error(`Timed out waiting for: ${what}${lastError ? ` (last error: ${lastError})` : ''}`);
}

export async function run(): Promise<void> {
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    assert.ok(workspace, 'the test workspace is open');
    const guides = path.join(workspace, 'docs', 'guides');
    const guide = (name: string) => vscode.Uri.file(path.join(guides, name));
    const answers = (name: string): Record<string, unknown> | undefined => {
        const file = path.join(guides, name);
        return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).storage as Record<string, unknown>) : undefined;
    };
    const sampleState = () => answers('sample.answers.json')?.['sample-guide-state'] as { opened: number; ticks: object } | undefined;
    /** The count of tick boxes in an answers file. */
    const progress = (name: string): { done: number; total: number } | undefined => {
        const file = path.join(guides, name);
        return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).progress : undefined;
    };

    const extension = vscode.extensions.getExtension<WorkspaceGuidesApi>('BerrevoetsSystems.workspace-guides');
    assert.ok(extension, 'the extension is installed in the test copy of VS Code');
    const api = await extension.activate();
    const clipboardBefore = await vscode.env.clipboard.readText();

    const checks: Array<[string, () => Promise<void>]> = [
        [
            'a guide that stores with localStorage gets an answers file next to it',
            async () => {
                await vscode.commands.executeCommand('workspaceGuides.openFile', guide('sample.html'));
                const state = await waitFor('sample.answers.json with opened = 1', () => (sampleState()?.opened === 1 ? sampleState() : undefined));
                assert.deepEqual(state, { opened: 1, ticks: {} });
                assert.equal(answers('sample.answers.json')?.['sample-plain'], 'text value');
                assert.deepEqual(api.openGuides().map((p) => path.basename(p)), ['sample.html']);
                const text = fs.readFileSync(path.join(guides, 'sample.answers.json'), 'utf8');
                assert.ok(text.includes('"guide": "sample.html"') && text.endsWith('\n'), 'the file is readable text');
            },
        ],
        [
            'the tick boxes of the page are counted into the answers file',
            async () => {
                const count = await waitFor('a count in sample.answers.json', () => progress('sample.answers.json'));
                assert.deepEqual(count, { done: 0, total: 2 });
            },
        ],
        [
            'after a reload the page gets back what it stored',
            async () => {
                await vscode.commands.executeCommand('workspaceGuides.reload');
                await waitFor('opened = 2', () => (sampleState()?.opened === 2 ? true : undefined));
            },
        ],
        [
            'a change to the answers file from outside reaches the open guide',
            async () => {
                await sleep(1500); // let the writes of the previous check settle
                const file = path.join(guides, 'sample.answers.json');
                const changed = JSON.parse(fs.readFileSync(file, 'utf8'));
                changed.storage['sample-guide-state'].opened = 10;
                changed.storage['sample-guide-state'].ticks = { one: true };
                fs.writeFileSync(file, JSON.stringify(changed, null, 2) + '\n');
                const state = await waitFor('opened = 11', () => (sampleState()?.opened === 11 ? sampleState() : undefined));
                assert.deepEqual(state?.ticks, { one: true });
                // The page ticked its first box from those answers: the count follows.
                await waitFor('a count of 1 of 2', () => (progress('sample.answers.json')?.done === 1 ? true : undefined));
                assert.deepEqual(progress('sample.answers.json'), { done: 1, total: 2 });
            },
        ],
        [
            'opening the same guide again uses its tab',
            async () => {
                await vscode.commands.executeCommand('workspaceGuides.openFile', guide('sample.html'));
                await sleep(500);
                assert.equal(api.openGuides().length, 1);
                assert.equal(sampleState()?.opened, 11, 'the page was not loaded again');
            },
        ],
        [
            'answers that are already on disk reach the page',
            async () => {
                await vscode.commands.executeCommand('workspaceGuides.openFile', guide('existing.html'));
                const seen = await waitFor('existing-seen', () => answers('existing.answers.json')?.['existing-seen']);
                assert.deepEqual(seen, { ticks: { a: true } });
                assert.deepEqual(answers('existing.answers.json')?.['existing-state'], { ticks: { a: true } });
                await sleep(1200);
                assert.equal(progress('existing.answers.json'), undefined, 'a page without tick boxes gets no count');
            },
        ],
        [
            'copying in a guide reaches the clipboard',
            async () => {
                // A second editor group, with the focus: the guide opens there, away from the first group.
                await vscode.window.showTextDocument(guide('sample.html'), { viewColumn: vscode.ViewColumn.Two });
                await vscode.commands.executeCommand('workspaceGuides.openFile', guide('linked.html'));
                await waitFor('linked-copied', () => answers('linked.answers.json')?.['linked-copied']);
                assert.equal(await vscode.env.clipboard.readText(), 'from the guide');
            },
        ],
        [
            'a Markdown link opens the Markdown preview in the guide\'s own editor group, at the heading',
            async () => {
                const groupOf = (isWanted: (tab: vscode.Tab) => boolean) =>
                    vscode.window.tabGroups.all.find((group) => group.tabs.some(isWanted));
                const isGuide = (tab: vscode.Tab) => tab.label === 'Guide That Clicks';
                const isPreview = (tab: vscode.Tab) =>
                    tab.input instanceof vscode.TabInputCustom && tab.input.viewType === 'vscode.markdown.preview.editor';

                const previewGroup = await waitFor('a Markdown preview tab', () => groupOf(isPreview));
                assert.equal(groupOf(isGuide)?.viewColumn, vscode.ViewColumn.Two, 'the guide is in the second group');
                assert.equal(previewGroup.viewColumn, vscode.ViewColumn.Two, 'the preview is in the same group as the guide');
                const preview = previewGroup.tabs.find(isPreview)?.input as vscode.TabInputCustom;
                assert.equal(path.basename(preview.uri.fsPath), 'notes.md');
                assert.equal(preview.uri.fragment, 'second-part', 'the heading of the link travels with the address');
                assert.equal(vscode.window.tabGroups.all.flatMap((group) => group.tabs).filter(isPreview).length, 1);
            },
        ],
        [
            'the Guides list finds every sample guide, also in a folder spelled Docs/Guides',
            async () => {
                assert.deepEqual((await api.listGuides()).sort(), [
                    'Manual/Docs/Guides/Cased.hTmL',
                    'docs/guides/existing.html',
                    'docs/guides/linked.html',
                    'docs/guides/sample.html',
                ]);
                await vscode.commands.executeCommand('workspaceGuides.refresh');
            },
        ],
    ];

    const failed: string[] = [];
    try {
        for (const [name, check] of checks) {
            try {
                await check();
                console.log(`  ok    ${name}`);
            } catch (error) {
                failed.push(name);
                console.error(`  FAIL  ${name}\n${error instanceof Error ? error.stack : error}`);
            }
        }
    } finally {
        api.flush();
        await vscode.env.clipboard.writeText(clipboardBefore);
        await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    }
    if (failed.length > 0) {
        throw new Error(`${failed.length} of ${checks.length} checks failed: ${failed.join('; ')}`);
    }
    console.log(`  all ${checks.length} checks passed`);
}
