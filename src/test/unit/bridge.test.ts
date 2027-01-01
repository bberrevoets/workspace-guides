/**
 * The bridge script, run in a small stand-in for a browser page: enough to check the storage look-alike, the
 * clipboard and what a click on a link does. The real webview is covered by the integration test.
 */
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import * as vm from 'node:vm';
import { fillBridge } from '../../core/html';

const bridgeSource = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'media', 'bridge.js'), 'utf8');

interface StorageLike {
    readonly length: number;
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
    clear(): void;
    key(index: number): string | null;
}

interface FakeElement {
    nodeType: 1;
    localName: string;
    parentNode: FakeElement | null;
    open?: boolean;
    scrolled?: boolean;
    attributes: Record<string, string>;
    getAttribute(name: string): string | null;
    getAttributeNS(namespace: string, name: string): string | null;
    scrollIntoView(): void;
}

function element(localName: string, attributes: Record<string, string> = {}, parent: FakeElement | null = null): FakeElement {
    return {
        nodeType: 1,
        localName,
        parentNode: parent,
        attributes,
        getAttribute(name) {
            return name in this.attributes ? this.attributes[name] : null;
        },
        getAttributeNS(_namespace, name) {
            return `xlink:${name}` in this.attributes ? this.attributes[`xlink:${name}`] : null;
        },
        scrollIntoView() {
            this.scrolled = true;
        },
    };
}

interface FakeBox {
    checked: boolean;
    disabled?: boolean;
    skip?: boolean;
    hasAttribute(name: string): boolean;
}

function box(checked: boolean, extra: { disabled?: boolean; skip?: boolean } = {}): FakeBox {
    return { checked, ...extra, hasAttribute: (name) => name === 'data-guide-skip' && extra.skip === true };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function page(storage: Record<string, string> = {}, ids: Record<string, FakeElement> = {}, boxes?: FakeBox[]) {
    const posted: Array<Record<string, unknown>> = [];
    const listeners: Record<string, Array<(event: unknown) => void>> = {};
    let state: unknown;
    const window: Record<string, unknown> = {
        scrollY: 0,
        scrolledTo: undefined as number | undefined,
        addEventListener(type: string, listener: (event: unknown) => void) {
            (listeners[type] ??= []).push(listener);
        },
        scrollTo(_x: number, y: number) {
            window.scrolledTo = y;
        },
    };
    const navigator: Record<string, unknown> = {};
    const document: Record<string, unknown> = {
        readyState: 'complete',
        addEventListener() {},
        getElementById: (id: string) => ids[id] ?? null,
        getElementsByName: () => [],
    };
    if (boxes) {
        document.querySelectorAll = () => boxes;
    }
    const context = vm.createContext({
        window,
        navigator,
        document,
        setTimeout,
        Promise,
        acquireVsCodeApi: () => ({
            postMessage: (message: Record<string, unknown>) => posted.push(JSON.parse(JSON.stringify(message))),
            getState: () => state,
            setState: (next: unknown) => {
                // A copy made here: the page's objects come from another JavaScript world and never compare equal.
                state = JSON.parse(JSON.stringify(next));
            },
        }),
    });
    vm.runInContext(fillBridge(bridgeSource, storage, { guide: 'check.html' }), context);
    const fire = (type: string, event: unknown) => (listeners[type] ?? []).forEach((listener) => listener(event));
    return { window, navigator, posted, fire, getState: () => state, localStorage: window.localStorage as StorageLike };
}

function click(target: FakeElement) {
    return {
        button: 0,
        target,
        prevented: false,
        stopped: false,
        preventDefault() {
            this.prevented = true;
        },
        stopImmediatePropagation() {
            this.stopped = true;
        },
    };
}

test('the bridge source holds its data marker once and no closing script tag', () => {
    assert.equal(bridgeSource.split('__WG_DATA__').length, 2);
    assert.ok(!/<\/script/i.test(bridgeSource));
});

test('the page says it is ready and keeps the guide in the tab state', () => {
    const p = page();
    assert.deepEqual(p.posted, [{ t: 'ready' }]);
    assert.deepEqual(p.getState(), { guide: 'check.html', scrollY: 0 });
});

test('localStorage starts with the answers and reports every change, whole', () => {
    const p = page({ state: '{"a":1}' });
    const ls = p.localStorage;
    assert.equal(ls.getItem('state'), '{"a":1}');
    assert.equal(ls.getItem('missing'), null);
    assert.equal(ls.length, 1);

    ls.setItem('other', 12 as unknown as string);
    assert.equal(ls.getItem('other'), '12');
    assert.deepEqual(p.posted.at(-1), { t: 'storage', data: { state: '{"a":1}', other: '12' } });

    const before = p.posted.length;
    ls.setItem('other', '12');
    assert.equal(p.posted.length, before, 'the same value again is not a change');

    ls.removeItem('state');
    assert.deepEqual(p.posted.at(-1), { t: 'storage', data: { other: '12' } });
    assert.equal(ls.key(0), 'other');
    assert.equal(ls.key(5), null);

    ls.clear();
    assert.deepEqual(p.posted.at(-1), { t: 'storage', data: {} });
    assert.equal(ls.length, 0);
});

test('localStorage also works as a plain object', () => {
    const p = page({ a: '1' });
    const ls = p.localStorage as unknown as Record<string, string>;
    assert.equal(ls.a, '1');
    ls.b = '2';
    assert.equal(p.localStorage.getItem('b'), '2');
    assert.deepEqual(Object.keys(ls), ['a', 'b']);
    assert.equal(JSON.stringify(ls), '{"a":"1","b":"2"}');
    assert.ok('a' in ls);
    delete ls.a;
    assert.equal(p.localStorage.getItem('a'), null);
    assert.equal(typeof p.localStorage.getItem, 'function', 'a key cannot hide a method');
});

test('a key that looks like an object member is only a key', () => {
    const p = page();
    assert.equal(p.localStorage.getItem('toString'), null);
    assert.equal(p.localStorage.getItem('__proto__'), null);
    p.localStorage.setItem('__proto__', 'x');
    assert.equal(p.localStorage.getItem('__proto__'), 'x');
    assert.deepEqual(p.posted.at(-1), { t: 'storage', data: JSON.parse('{"__proto__":"x"}') });
});

test('copying goes through the extension and waits for its answer', async () => {
    const p = page();
    const clipboard = p.navigator.clipboard as { writeText(text: string): Promise<void>; readText(): Promise<string> };
    let done = false;
    const writing = clipboard.writeText('hello').then(() => {
        done = true;
    });
    const sent = p.posted.at(-1) as { t: string; text: string; id: number };
    assert.equal(sent.t, 'clipWrite');
    assert.equal(sent.text, 'hello');
    await Promise.resolve();
    assert.equal(done, false);
    p.fire('message', { data: { t: 'answer', id: sent.id, value: true } });
    await writing;
    assert.equal(done, true);

    const reading = clipboard.readText();
    const ask = p.posted.at(-1) as { id: number };
    p.fire('message', { data: { t: 'answer', id: ask.id, value: 'pasted' } });
    assert.equal(await reading, 'pasted');
});

test('a click on a link to a file or a web address is handed to the extension', () => {
    const p = page();
    const link = element('a', { href: '../../README.md#setup' });
    const inside = element('span', {}, link);
    const event = click(inside);
    p.fire('click', event);
    assert.deepEqual(p.posted.at(-1), { t: 'open', href: '../../README.md#setup' });
    assert.ok(event.prevented && event.stopped);
});

test('a jump inside the page scrolls there and opens the folds around the target', () => {
    const fold = element('details');
    fold.open = false;
    const target = element('h2', {}, fold);
    const p = page({}, { 'grp-A': target });
    const before = p.posted.length;

    const event = click(element('a', { href: '#grp-A' }));
    p.fire('click', event);
    assert.ok(target.scrolled);
    assert.equal(fold.open, true);
    assert.ok(event.prevented);
    assert.ok(!event.stopped, "the page's own click handlers still run");
    assert.equal(p.posted.length, before, 'nothing is sent for a jump');
});

test('a link in an SVG drawing works, with either way of writing its address', () => {
    const target = element('section');
    const p = page({}, { 'grp-B': target });
    p.fire('click', click(element('rect', {}, element('a', { 'xlink:href': '#grp-B' }))));
    assert.ok(target.scrolled);

    p.fire('click', click(element('a', { 'xlink:href': 'other.html' })));
    assert.deepEqual(p.posted.at(-1), { t: 'open', href: 'other.html' });
});

test('clicks that are left alone', () => {
    const p = page();
    const before = p.posted.length;
    const missing = click(element('a', { href: '#nowhere' }));
    p.fire('click', missing);
    assert.ok(!missing.prevented, 'a jump to nothing is left to the page');
    const script = click(element('a', { href: 'javascript:void(0)' }));
    p.fire('click', script);
    assert.ok(!script.prevented);
    p.fire('click', click(element('button')));
    p.fire('click', { ...click(element('a', { href: 'a.md' })), button: 1 });
    assert.equal(p.posted.length, before);
});

test('window.open is handed to the extension too', () => {
    const p = page();
    (p.window.open as (url: string) => unknown)('https://example.com');
    assert.deepEqual(p.posted.at(-1), { t: 'open', href: 'https://example.com' });
});

test('the extension can make the page jump to a heading', () => {
    const target = element('h2');
    const p = page({}, { setup: target });
    p.fire('message', { data: { t: 'scrollTo', id: 'setup' } });
    assert.ok(target.scrolled);
});

test('the tick boxes of the page are counted and reported', async () => {
    const boxes = [box(true), box(false), box(false)];
    const p = page({}, {}, boxes);
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 1, total: 3 });

    boxes[1].checked = true;
    p.fire('change', {});
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 2, total: 3 });

    const before = p.posted.length;
    p.fire('change', {});
    await sleep(250);
    assert.equal(p.posted.length, before, 'the same count is not reported twice');
});

test('a box that is switched off or marked data-guide-skip is not a step', async () => {
    const p = page({}, {}, [box(true), box(true, { disabled: true }), box(true, { skip: true }), box(false)]);
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 1, total: 2 });
});

test('a page that saves is counted again: its script may have ticked a box', async () => {
    const boxes = [box(false), box(false)];
    const p = page({}, {}, boxes);
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 0, total: 2 });
    boxes[0].checked = true; // by the page's own script: no change event
    p.localStorage.setItem('state', '{"one":true}');
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 1, total: 2 });
});

test('a page without tick boxes reports an empty count once', async () => {
    const p = page({}, {}, []);
    await sleep(250);
    assert.deepEqual(p.posted.at(-1), { t: 'progress', done: 0, total: 0 });
});
