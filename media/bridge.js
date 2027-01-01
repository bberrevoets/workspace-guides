/*
 * Workspace Guides bridge. Runs inside the guide's page, before the guide's own scripts.
 *
 * A guide is a normal web page. It saves its state with localStorage, copies with navigator.clipboard and links to
 * other files. Inside a VS Code tab those three have to go to the extension, and this script sends them there:
 *   - localStorage becomes a look-alike that holds what the answers file holds and reports every change;
 *   - navigator.clipboard goes through VS Code's clipboard;
 *   - a click on a link to a file or a web address is handed over; a jump inside the page is done here;
 *   - the tick boxes of the page are counted (ticked and all) for the Guides list.
 *
 * The extension puts the start data in place of the marker below. Keep this file free of closing script tags.
 */
(function () {
    'use strict';

    var start = __WG_DATA__;
    var api = acquireVsCodeApi();

    function post(message) {
        api.postMessage(message);
    }

    // ---- localStorage -------------------------------------------------------------------------------------------

    var store = Object.create(null);
    Object.keys(start.storage).forEach(function (key) {
        store[key] = String(start.storage[key]);
    });

    function sync() {
        // Without a prototype, so a key named "__proto__" is kept as the plain key it is.
        var copy = Object.create(null);
        Object.keys(store).forEach(function (key) {
            copy[key] = store[key];
        });
        post({ t: 'storage', data: copy });
        countSoon(); // a page that saves has usually just changed a tick box, also when its script did that
    }

    var methods = {
        getItem: function (key) {
            key = String(key);
            return key in store ? store[key] : null;
        },
        setItem: function (key, value) {
            key = String(key);
            value = String(value);
            if (store[key] !== value) {
                store[key] = value;
                sync();
            }
        },
        removeItem: function (key) {
            key = String(key);
            if (key in store) {
                delete store[key];
                sync();
            }
        },
        clear: function () {
            if (Object.keys(store).length > 0) {
                store = Object.create(null);
                sync();
            }
        },
        key: function (index) {
            var keys = Object.keys(store);
            return index >= 0 && index < keys.length ? keys[index] : null;
        },
    };

    // A Proxy, because pages may also write localStorage.name = value, or list its keys.
    var storage = new Proxy(methods, {
        get: function (target, name) {
            if (name === 'length') {
                return Object.keys(store).length;
            }
            if (typeof name === 'symbol' || Object.prototype.hasOwnProperty.call(target, name)) {
                return target[name];
            }
            return name in store ? store[name] : undefined;
        },
        set: function (target, name, value) {
            if (typeof name !== 'symbol') {
                methods.setItem(name, value);
            }
            return true;
        },
        deleteProperty: function (target, name) {
            if (typeof name !== 'symbol') {
                methods.removeItem(name);
            }
            return true;
        },
        has: function (target, name) {
            return name in target || (typeof name !== 'symbol' && name in store);
        },
        ownKeys: function () {
            return Object.keys(store);
        },
        getOwnPropertyDescriptor: function (target, name) {
            if (typeof name !== 'symbol' && name in store) {
                return { value: store[name], writable: true, enumerable: true, configurable: true };
            }
            return undefined;
        },
    });

    try {
        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            enumerable: true,
            get: function () {
                return storage;
            },
        });
    } catch (error) {
        post({ t: 'problem', text: 'The storage of this guide could not be connected: ' + error });
    }

    // ---- progress: how many tick boxes are ticked -----------------------------------------------------------------

    var lastCount = '';
    var countTimer = 0;

    /** Counts the page's tick boxes and reports the count when it changed. A box marked data-guide-skip is left out. */
    function count() {
        countTimer = 0;
        if (!document.querySelectorAll) {
            return;
        }
        var boxes = document.querySelectorAll('input[type="checkbox"]');
        var total = 0;
        var done = 0;
        for (var i = 0; i < boxes.length; i++) {
            var box = boxes[i];
            if (box.disabled || box.hasAttribute('data-guide-skip')) {
                continue;
            }
            total += 1;
            if (box.checked) {
                done += 1;
            }
        }
        var now = done + '/' + total;
        if (now !== lastCount) {
            lastCount = now;
            post({ t: 'progress', done: done, total: total });
        }
    }

    function countSoon() {
        if (!countTimer) {
            countTimer = setTimeout(count, 150);
        }
    }

    // A tick by hand, the page filling its boxes from what it stored, and boxes a script adds later.
    window.addEventListener('change', countSoon, true);
    window.addEventListener('load', function () {
        countSoon();
        setTimeout(countSoon, 600);
    });
    if (typeof MutationObserver === 'function' && document.documentElement) {
        new MutationObserver(countSoon).observe(document.documentElement, { childList: true, subtree: true });
    }

    // ---- questions to the extension that get an answer ----------------------------------------------------------

    var waiting = Object.create(null);
    var lastId = 0;

    function ask(message) {
        return new Promise(function (resolve) {
            lastId += 1;
            waiting[lastId] = resolve;
            message.id = lastId;
            post(message);
        });
    }

    // ---- clipboard ----------------------------------------------------------------------------------------------

    var clipboard = {
        writeText: function (text) {
            return ask({ t: 'clipWrite', text: String(text) }).then(function () {});
        },
        readText: function () {
            return ask({ t: 'clipRead' }).then(function (text) {
                return typeof text === 'string' ? text : '';
            });
        },
    };

    try {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            get: function () {
                return clipboard;
            },
        });
    } catch (error) {
        // The page's own fallback for copying still works.
    }

    // ---- links --------------------------------------------------------------------------------------------------

    var XLINK = 'http://www.w3.org/1999/xlink';

    /** The link a click landed in, as { href } with the address as written in the page; null when there is none. */
    function linkOf(node) {
        while (node && node.nodeType === 1) {
            if (String(node.localName).toLowerCase() === 'a') {
                var href = node.getAttribute('href');
                if (href === null && node.getAttributeNS) {
                    href = node.getAttributeNS(XLINK, 'href');
                }
                if (href !== null && href !== undefined) {
                    return { href: String(href) };
                }
            }
            node = node.parentNode;
        }
        return null;
    }

    function scrollToId(id) {
        if (!id) {
            window.scrollTo(0, 0);
            return true;
        }
        var target = document.getElementById(id) || document.getElementsByName(id)[0];
        if (!target) {
            return false;
        }
        // A target inside a folded <details> is invisible until every fold around it is open.
        for (var node = target; node && node.nodeType === 1; node = node.parentNode) {
            if (String(node.localName).toLowerCase() === 'details') {
                node.open = true;
            }
        }
        target.scrollIntoView({ block: 'start' });
        return true;
    }

    function decode(text) {
        try {
            return decodeURIComponent(text);
        } catch (error) {
            return text;
        }
    }

    // In the capture phase, so this runs before VS Code's own handler, which would send a link to a local file
    // to the web browser.
    window.addEventListener(
        'click',
        function (event) {
            if (event.button !== 0) {
                return;
            }
            var link = linkOf(event.target);
            if (!link) {
                return;
            }
            var href = link.href.trim();
            if (href === '' || /^javascript:/i.test(href)) {
                return;
            }
            if (href.charAt(0) === '#') {
                // A jump inside the page. The page's own click handlers still run.
                if (scrollToId(decode(href.slice(1)))) {
                    event.preventDefault();
                }
                return;
            }
            event.preventDefault();
            event.stopImmediatePropagation();
            post({ t: 'open', href: href });
        },
        true,
    );

    window.open = function (url) {
        if (url) {
            post({ t: 'open', href: String(url) });
        }
        return null;
    };

    // ---- where the reader was -----------------------------------------------------------------------------------

    var state = api.getState() || {};
    var sameGuide = state.guide === start.meta.guide;
    var restoreY = sameGuide && typeof state.scrollY === 'number' ? state.scrollY : 0;
    state = { guide: start.meta.guide, scrollY: restoreY };
    api.setState(state);

    var jumpPending = false;
    var scrollTimer = 0;
    window.addEventListener(
        'scroll',
        function () {
            if (scrollTimer) {
                return;
            }
            scrollTimer = setTimeout(function () {
                scrollTimer = 0;
                state.scrollY = window.scrollY;
                api.setState(state);
            }, 200);
        },
        { passive: true },
    );

    window.addEventListener('load', function () {
        if (!jumpPending && restoreY > 0) {
            window.scrollTo(0, restoreY);
        }
    });

    // ---- messages from the extension ----------------------------------------------------------------------------

    window.addEventListener('message', function (event) {
        var message = event.data;
        if (!message || typeof message !== 'object') {
            return;
        }
        if (message.t === 'answer' && waiting[message.id]) {
            waiting[message.id](message.value);
            delete waiting[message.id];
        } else if (message.t === 'scrollTo') {
            jumpPending = true;
            scrollToId(String(message.id || ''));
        }
    });

    function ready() {
        post({ t: 'ready' });
        countSoon();
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ready);
    } else {
        ready();
    }
})();
