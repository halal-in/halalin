import assert from 'node:assert/strict';
import { test } from 'node:test';
import { router } from '@inertiajs/react';
import { initializeCrossTabHistory } from '../../resources/js/lib/cross-tab-history.ts';

const key = 'zawjan:history-epoch';
const nativeKey = 'historyKey';

function fixture(t, { shared = null, tab = '' } = {}) {
    function storage(epoch) {
        const values = new Map(epoch === null ? [] : [[key, epoch]]);
        return {
            getItem: (name) => values.get(name) ?? null,
            setItem: (name, value) => values.set(name, value),
            removeItem: (name) => values.delete(name),
        };
    }

    const localStorage = storage(shared);
    const sessionStorage = storage(tab);
    sessionStorage.setItem(nativeKey, 'previous');
    const browser = Object.assign(new EventTarget(), {
        localStorage,
        sessionStorage,
        crypto: globalThis.crypto,
    });
    Object.defineProperty(globalThis, 'window', {
        value: browser,
        configurable: true,
    });
    t.after(() => Reflect.deleteProperty(globalThis, 'window'));

    const events = new Map();
    t.mock.method(router, 'on', (name, callback) => events.set(name, callback));
    const clear = t.mock.method(router, 'clearHistory', () => {
        sessionStorage.removeItem(nativeKey);
    });
    const cancel = t.mock.method(router, 'cancelAll', () => {});

    return {
        browser,
        localStorage,
        sessionStorage,
        clear,
        cancel,
        emit: (name, detail) => events.get(name)({ detail }),
    };
}

test('an unset tab marker clears existing history before app startup', (t) => {
    const { sessionStorage } = fixture(t, { shared: 'current', tab: null });
    initializeCrossTabHistory();

    assert.equal(sessionStorage.getItem(nativeKey), null);
    assert.equal(sessionStorage.getItem(key), 'current');
});

test('a delayed storage event reads the epoch currently in storage', (t) => {
    const { browser, localStorage, sessionStorage, cancel } = fixture(t);
    initializeCrossTabHistory();
    localStorage.setItem(key, 'current');
    browser.dispatchEvent(
        Object.assign(new Event('storage'), {
            key,
            newValue: 'obsolete',
        }),
    );

    assert.equal(sessionStorage.getItem(nativeKey), null);
    browser.dispatchEvent(
        Object.assign(new Event('storage'), {
            key,
            newValue: 'also-obsolete',
        }),
    );
    assert.equal(cancel.mock.callCount(), 1);
});

test('restoration remains guarded past a late response until a fresh full visit succeeds', (t) => {
    const { browser, localStorage, sessionStorage, emit } = fixture(t);
    initializeCrossTabHistory();
    localStorage.setItem(key, 'current');
    browser.dispatchEvent(new Event('popstate'));
    assert.equal(sessionStorage.getItem(nativeKey), null);

    sessionStorage.setItem(nativeKey, 'recreated-by-old-update');
    emit('success', { visitId: 'old' });
    browser.dispatchEvent(
        Object.assign(new Event('pageshow'), { persisted: true }),
    );
    assert.equal(sessionStorage.getItem(nativeKey), null);

    emit('start', { visit: { id: 'fresh', only: [], except: [], reset: [] } });
    sessionStorage.setItem(nativeKey, 'recreated-before-fresh-commit');
    emit('success', { visitId: 'fresh' });
    assert.equal(sessionStorage.getItem(nativeKey), null);
    assert.equal(sessionStorage.getItem(key), 'current');

    sessionStorage.setItem(nativeKey, 'fresh');
    browser.dispatchEvent(new Event('popstate'));
    assert.equal(sessionStorage.getItem(nativeKey), 'fresh');
});

test('only a server clear signal publishes an opaque epoch', (t) => {
    const { localStorage, emit } = fixture(t);
    initializeCrossTabHistory();
    emit('navigate', { type: 'history', page: { clearHistory: true } });
    emit('beforeUpdate', { page: { clearHistory: false } });
    assert.equal(localStorage.getItem(key), null);

    emit('beforeUpdate', { page: { clearHistory: true } });
    const epoch = localStorage.getItem(key);
    assert.match(epoch, /^[0-9a-f]{32}$/);
    emit('navigate', { type: 'initial', page: { clearHistory: true } });
    assert.notEqual(localStorage.getItem(key), epoch);
});

test('throwing storage getters and native key removal stay inside the history module', (t) => {
    const { browser, emit, clear } = fixture(t);
    function denyStorage() {
        throw new DOMException('Storage denied', 'SecurityError');
    }

    Object.defineProperty(browser, 'sessionStorage', { get: denyStorage });
    clear.mock.mockImplementation(denyStorage);
    assert.doesNotThrow(initializeCrossTabHistory);
    assert.equal(clear.mock.callCount(), 1);

    Object.defineProperty(browser, 'localStorage', { get: denyStorage });
    assert.doesNotThrow(() =>
        emit('beforeUpdate', { page: { clearHistory: true } }),
    );
    assert.doesNotThrow(() => browser.dispatchEvent(new Event('popstate')));
});

test('directory history and bfcache restores require a fresh authorization response', (t) => {
    const { browser, cancel } = fixture(t);
    const reload = t.mock.fn();
    browser.location = { pathname: '/directory/42', reload };
    const main = { hidden: false };
    Object.defineProperty(globalThis, 'document', {
        value: { querySelector: () => main },
        configurable: true,
    });
    t.after(() => Reflect.deleteProperty(globalThis, 'document'));

    initializeCrossTabHistory('/directory');
    const staleRestore = t.mock.fn();
    browser.addEventListener('popstate', staleRestore);
    browser.dispatchEvent(new Event('popstate'));
    assert.equal(staleRestore.mock.callCount(), 0);
    assert.equal(cancel.mock.callCount(), 1);
    assert.equal(reload.mock.callCount(), 1);
    assert.equal(main.hidden, true);

    main.hidden = false;
    browser.dispatchEvent(
        Object.assign(new Event('pagehide'), { persisted: true }),
    );
    assert.equal(main.hidden, true);
    browser.dispatchEvent(
        Object.assign(new Event('pageshow'), { persisted: true }),
    );
    assert.equal(reload.mock.callCount(), 2);

    browser.location.pathname = '/pengajuan/42';
    browser.dispatchEvent(new Event('popstate'));
    assert.equal(staleRestore.mock.callCount(), 1);
    assert.equal(reload.mock.callCount(), 2);
});
