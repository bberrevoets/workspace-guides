/**
 * Checks on `package.json`, the extension's manifest, and on the files it names. VS Code reads the manifest itself,
 * so a mistake in it shows only in the running editor: these tests catch what can be caught without one.
 */
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';

const root = path.join(__dirname, '..', '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

interface MenuEntry {
    command: string;
    when?: string;
}

test('"Open as Guide" is offered for every spelling of .html and .htm', () => {
    for (const menu of ['explorer/context', 'editor/title']) {
        const entries: MenuEntry[] = manifest.contributes.menus[menu];
        const entry = entries.find((item) => item.command === 'workspaceGuides.openFile');
        assert.ok(entry?.when, `${menu} has the entry, with a condition`);
        // The condition is `resourceExtname =~ /pattern/flags`: VS Code tries the pattern on the file's ending.
        const match = /^resourceExtname =~ \/(.+)\/([a-z]*)$/.exec(entry.when);
        assert.ok(match, `${menu}: the condition is a pattern on the file's ending, found: ${entry.when}`);
        const pattern = new RegExp(match[1], match[2]);
        for (const ending of ['.html', '.htm', '.HTML', '.HTM', '.Html', '.hTmL', '.hTm']) {
            assert.ok(pattern.test(ending), `${menu}: ${ending} is a guide`);
        }
        for (const ending of ['', '.md', '.xhtml', '.htmlx', '.html5', '.ht', 'html', '.shtml', '.html.bak']) {
            assert.ok(!pattern.test(ending), `${menu}: ${ending} is not a guide`);
        }
    }
});

test('the icon is a real PNG, not the pointer file of a checkout without Git LFS', () => {
    const icon = fs.readFileSync(path.join(root, manifest.icon));
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.ok(
        icon.subarray(0, 8).equals(signature),
        `${manifest.icon} does not start like a PNG. In a clone made without Git LFS it is a small text file: run "git lfs install" and "git lfs pull".`,
    );
});
