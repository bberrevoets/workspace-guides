import * as assert from 'node:assert/strict';
import * as path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { classifyLink } from '../../core/links';

const root = path.resolve('project');
const guide = path.join(root, 'docs', 'guides', 'check.html');

test('web and mail links go outside', () => {
    assert.deepEqual(classifyLink('https://example.com/a?b=1#c', guide), { kind: 'external', url: 'https://example.com/a?b=1#c' });
    assert.deepEqual(classifyLink('HTTP://example.com', guide), { kind: 'external', url: 'HTTP://example.com' });
    assert.deepEqual(classifyLink('mailto:someone@example.com', guide), { kind: 'external', url: 'mailto:someone@example.com' });
});

test('a jump inside the page', () => {
    assert.deepEqual(classifyLink('#grp-A', guide), { kind: 'anchor', fragment: 'grp-A' });
    assert.deepEqual(classifyLink('#a%20b', guide), { kind: 'anchor', fragment: 'a b' });
    assert.deepEqual(classifyLink('?x=1#top', guide), { kind: 'anchor', fragment: 'top' });
});

test('a Markdown file, with and without a heading', () => {
    assert.deepEqual(classifyLink('../../README.md#enclosure-next-steps', guide), {
        kind: 'markdown',
        fsPath: path.join(root, 'README.md'),
        fragment: 'enclosure-next-steps',
    });
    assert.deepEqual(classifyLink('../board.MD', guide), { kind: 'markdown', fsPath: path.join(root, 'docs', 'board.MD'), fragment: '' });
});

test('another guide and other files', () => {
    assert.deepEqual(classifyLink('progress.html#step-3', guide), {
        kind: 'guide',
        fsPath: path.join(root, 'docs', 'guides', 'progress.html'),
        fragment: 'step-3',
    });
    assert.deepEqual(classifyLink('../parts/My%20Part.pdf', guide), {
        kind: 'file',
        fsPath: path.join(root, 'docs', 'parts', 'My Part.pdf'),
        fragment: '',
    });
});

test('a link that starts with a slash counts from the workspace folder', () => {
    assert.deepEqual(classifyLink('/docs/readme.md', guide, root), { kind: 'markdown', fsPath: path.join(root, 'docs', 'readme.md'), fragment: '' });
});

test('a file link and a Windows path', () => {
    const target = path.join(root, 'notes.md');
    assert.deepEqual(classifyLink(pathToFileURL(target).href + '#x', guide), { kind: 'markdown', fsPath: target, fragment: 'x' });
    if (process.platform === 'win32') {
        assert.deepEqual(classifyLink('C:\\docs\\a.md', guide), { kind: 'markdown', fsPath: 'C:\\docs\\a.md', fragment: '' });
    }
});

test('links that are not followed', () => {
    assert.equal(classifyLink('javascript:alert(1)', guide).kind, 'ignored');
    assert.equal(classifyLink('data:text/html,hi', guide).kind, 'ignored');
    assert.equal(classifyLink('vscode://file/x', guide).kind, 'ignored');
    assert.equal(classifyLink('command:workbench.action.quit', guide).kind, 'ignored');
    assert.equal(classifyLink('   ', guide).kind, 'ignored');
});
