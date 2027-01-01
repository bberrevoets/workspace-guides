import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { globToRegExp, matchesGlob } from '../../core/glob';

const GUIDES = '**/docs/guides/**/*.{html,htm}';
const SKIP = '**/{node_modules,.git,bin,obj,out,dist,build}/**';

test('the default pattern finds guides at any depth', () => {
    assert.ok(matchesGlob('docs/guides/check.html', GUIDES));
    assert.ok(matchesGlob('docs/guides/sub/deeper/check.htm', GUIDES));
    assert.ok(matchesGlob('firmware/docs/guides/check.html', GUIDES));
    assert.ok(!matchesGlob('docs/check.html', GUIDES));
    assert.ok(!matchesGlob('docs/guides/check.md', GUIDES));
    assert.ok(!matchesGlob('docs/guides/check.html.bak', GUIDES));
    assert.ok(!matchesGlob('mydocs/guides/check.html', GUIDES), 'a folder name has to fit as a whole');
});

test('upper and lower case make no difference', () => {
    assert.ok(matchesGlob('Docs/guides/core-carrier.html', GUIDES));
    assert.ok(matchesGlob('DOCS/Guides/Check.HTML', GUIDES));
    assert.ok(matchesGlob('docs/guides/check.html', '**/Docs/Guides/**/*.HTML'));
});

test('backslashes of a Windows path are taken as slashes', () => {
    assert.ok(matchesGlob('Docs\\guides\\check.html', GUIDES));
    assert.ok(matchesGlob('docs/guides/check.html', '**\\docs\\guides\\**\\*.html'));
});

test('the default skip pattern', () => {
    assert.ok(matchesGlob('node_modules/pkg/docs/guides/a.html', SKIP));
    assert.ok(matchesGlob('app/bin/Debug/docs/guides/a.html', SKIP));
    assert.ok(matchesGlob('Build/docs/guides/a.html', SKIP));
    assert.ok(!matchesGlob('docs/guides/a.html', SKIP));
    assert.ok(!matchesGlob('docs/guides/build-guide.html', SKIP), 'a file name that starts like a skipped folder');
});

test('stars and question marks stay inside one name', () => {
    assert.ok(matchesGlob('docs/a.html', 'docs/*.html'));
    assert.ok(!matchesGlob('docs/sub/a.html', 'docs/*.html'));
    assert.ok(matchesGlob('docs/a1.html', 'docs/a?.html'));
    assert.ok(!matchesGlob('docs/a/.html', 'docs/a?.html'));
    assert.ok(matchesGlob('docs/sub/a.html', 'docs/**'));
    assert.ok(matchesGlob('a/b/c/guide.html', '**/guide.html'));
    assert.ok(matchesGlob('guide.html', '**/guide.html'), '** also stands for no folder at all');
});

test('a pattern without a slash counts for the file name in any folder', () => {
    assert.ok(matchesGlob('a/b/check.html', '*.html'));
    assert.ok(matchesGlob('check.html', '*.html'));
    assert.ok(!matchesGlob('a/b/check.md', '*.html'));
});

test('groups, nested groups and character sets', () => {
    assert.ok(matchesGlob('guides/a.htm', '{docs,guides}/*.{html,htm}'));
    assert.ok(matchesGlob('manual/en/a.html', '{docs,manual/{en,nl}}/*.html'));
    assert.ok(!matchesGlob('manual/de/a.html', '{docs,manual/{en,nl}}/*.html'));
    assert.ok(matchesGlob('docs/step-3.html', 'docs/step-[0-9].html'));
    assert.ok(!matchesGlob('docs/step-x.html', 'docs/step-[0-9].html'));
    assert.ok(matchesGlob('docs/step-x.html', 'docs/step-[!0-9].html'));
    assert.ok(!matchesGlob('docs/step-/.html', 'docs/step-[!0-9].html'));
});

test('characters that mean something in a regular expression are taken literally', () => {
    assert.ok(matchesGlob('docs (old)/a+b.html', 'docs (old)/a+b.html'));
    assert.ok(!matchesGlob('docs (old)/aab.html', 'docs (old)/a+b.html'));
    assert.ok(matchesGlob('a.b/c.html', 'a.b/*.html'));
    assert.ok(!matchesGlob('axb/c.html', 'a.b/*.html'));
    assert.ok(matchesGlob('a{b.html', 'a{b.html'), 'a brace that never closes is a plain character');
});

test('a leading ./ or / is dropped', () => {
    assert.equal(globToRegExp('./docs/*.html').source, globToRegExp('docs/*.html').source);
    assert.ok(matchesGlob('docs/a.html', '/docs/*.html'));
});
