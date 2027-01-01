import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { contentSecurityPolicy, extractTitle, jsonForScript, keysUsedByGuide, prepareGuideHtml } from '../../core/html';

const options = {
    baseHref: 'https://file.test/docs/guides/',
    cspSource: 'https://file.test',
    bridgeSource: 'var start = __WG_DATA__;',
    storage: { key: '{"a":"</script><b>"}' },
    meta: { guide: 'C:\\project\\check.html' },
};

test('the title of a page', () => {
    assert.equal(extractTitle('<html><head><title>Open  Points &amp; more</title></head></html>'), 'Open Points & more');
    assert.equal(extractTitle('<TITLE lang="en">\n  A\n  B </TITLE>'), 'A B');
    assert.equal(extractTitle('<title></title>'), undefined);
    assert.equal(extractTitle('<p>no title</p>'), undefined);
});

test('JSON inside a script can never close the script', () => {
    const text = jsonForScript({ a: '</script>', b: '\u2028' });
    assert.ok(!text.includes('<'));
    assert.ok(!text.includes('\u2028'));
    assert.deepEqual(JSON.parse(text), { a: '</script>', b: '\u2028' });
});

test('the additions go to the top of the head, before the page\'s own scripts', () => {
    const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><script>own()</script></head><body></body></html>';
    const out = prepareGuideHtml(html, options);
    const bridgeAt = out.indexOf('var start =');
    assert.ok(bridgeAt > out.indexOf('<head>'));
    assert.ok(bridgeAt < out.indexOf('own()'));
    assert.ok(out.indexOf('<base href="https://file.test/docs/guides/">') < bridgeAt);
    assert.ok(out.includes('Content-Security-Policy'));
    assert.ok(out.startsWith('<!doctype html><html lang="en"><head>'));
    assert.ok(out.endsWith('<script>own()</script></head><body></body></html>'));
});

test('the start data is filled in and cannot break out of its script', () => {
    const out = prepareGuideHtml('<head></head>', options);
    assert.ok(!out.includes('__WG_DATA__'));
    const script = /<script>([\s\S]*?)<\/script>/.exec(out)?.[1] ?? '';
    const data = JSON.parse(script.replace('var start = ', '').replace(/;$/, ''));
    assert.deepEqual(data, { storage: options.storage, meta: options.meta });
});

test('a dollar sign in the data is not read as a replace pattern', () => {
    const out = prepareGuideHtml('<head></head>', { ...options, storage: { price: "$& $1 $'" } });
    assert.ok(out.includes("$& $1 $'"));
});

test('pages without a head, and without html', () => {
    assert.ok(prepareGuideHtml('<html><body>x</body></html>', options).startsWith('<html><head><meta charset'));
    assert.ok(prepareGuideHtml('<p>x</p>', options).startsWith('<head><meta charset'));
    assert.ok(prepareGuideHtml('<p>x</p>', options).endsWith('</head><p>x</p>'));
});

test('a forced reload changes the page text', () => {
    assert.notEqual(prepareGuideHtml('<head></head>', { ...options, reloadCount: 1 }), prepareGuideHtml('<head></head>', { ...options, reloadCount: 2 }));
});

test('the security policy names the webview and allows the page\'s own scripts', () => {
    const policy = contentSecurityPolicy('https://file.test');
    assert.ok(policy.startsWith("default-src 'none'"));
    assert.ok(policy.includes("script-src https://file.test https: 'unsafe-inline'"));
});

test('only keys the guide mentions are the guide\'s', () => {
    const html = "<script>var KEY = 'filamentscale-open-points';</script>";
    assert.deepEqual(keysUsedByGuide(html, ['filamentscale-open-points', 'other-guide', '']), ['filamentscale-open-points']);
});
