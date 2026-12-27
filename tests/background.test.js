// Runs the whole background script against a small stand-in for the browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, manifest, plain } = require('./load');

const PAGE = { tab: { id: 7, incognito: false } };

async function start(saved = {}) {
  const store = structuredClone(saved);
  const listeners = {};
  const on = name => ({ addListener: listener => { listeners[name] = listener; } });
  const calls = { opened: [], closed: [] };
  const browser = {
    storage: {
      local: {
        async get(keys) {
          const names = Array.isArray(keys) ? keys : Object.keys(keys);
          const found = Array.isArray(keys) ? {} : structuredClone(plain(keys));
          names.forEach(name => { if (name in store) found[name] = structuredClone(store[name]); });
          return found;
        },
        async set(values) { Object.assign(store, plain(values)); },
        async remove(names) { [].concat(names).forEach(name => delete store[name]); }
      },
      onChanged: on('changed')
    },
    runtime: { onMessage: on('message'), onInstalled: on('installed'), getURL: path => path },
    alarms: { create() {}, clear() {}, onAlarm: on('alarm') },
    tabs: {
      query: async () => [],
      create: tab => calls.opened.push(tab.url),
      remove: async id => { calls.closed.push(id); },
      onUpdated: on('updated')
    },
    browserAction: { setTitle: async () => {}, setIcon: async () => {} }
  };
  const { ready } = load(manifest.background.scripts, ['ready: enqueue(() => {})'], { browser });
  await ready;
  return { store, calls, listeners, send: (message, sender = {}) => listeners.message(message, sender) };
}

test('quick changes do not overwrite each other', async () => {
  const { send, store } = await start();
  await Promise.all([send({ type: 'addSite', pattern: 'a.com' }), send({ type: 'addSite', pattern: 'b.com' })]);
  assert.deepEqual(store.patterns.map(site => site.pattern), ['a.com', 'b.com']);
});

test('reports a refused change and leaves the state alone', async () => {
  const { send, store } = await start();
  const reply = await send({ type: 'removeSite', pattern: 'a.com' });
  assert.match(reply.error, /not on your list/);
  assert.equal(store.patterns, undefined);
});

test('shows the pause screen from the chosen visit', async () => {
  const { send, store } = await start({ patterns: [{ name: 'A', pattern: 'a.com' }], pauseFromVisit: 2 });
  assert.equal((await send({ type: 'arrive', pattern: 'a.com' }, PAGE)).pause, false);
  await send({ type: 'activity', pattern: 'a.com', seconds: 30 }, PAGE);
  Object.values(store.stats)[0]['a.com'].last -= 3 * 60 * 1000;
  const reply = plain(await send({ type: 'arrive', pattern: 'a.com' }, PAGE));
  assert.equal(reply.pause, true);
  assert.equal(reply.visits, 2);
  assert.equal(reply.seconds, 30);
});

test('keeps no history for private windows or sites that are not listed', async () => {
  const { send, store } = await start({ patterns: [{ name: 'A', pattern: 'a.com' }] });
  await send({ type: 'arrive', pattern: 'a.com' }, { tab: { id: 1, incognito: true } });
  await send({ type: 'arrive', pattern: 'b.com' }, PAGE);
  assert.equal(store.stats, undefined);
});

test('forgets days older than a week', async () => {
  const { send, store } = await start({ patterns: [{ name: 'A', pattern: 'a.com' }], stats: { '2020-1-1': {} } });
  await send({ type: 'arrive', pattern: 'a.com' }, PAGE);
  assert.equal(Object.keys(store.stats).length, 1);
  assert.ok(!('2020-1-1' in store.stats));
});

test('turns a timer from version 1 into a focus lock', async () => {
  const until = Date.now() + 60 * 60 * 1000;
  const { store } = await start({ enabled: true, enabledUntil: until, blurEnabled: true, blurIntensity: 2 });
  assert.equal(store.lockedUntil, until);
  assert.equal(store.blur, 8);
  assert.ok(!('enabledUntil' in store));
});

test('opens the welcome page on install only', async () => {
  const { listeners, calls } = await start();
  listeners.installed({ reason: 'update' });
  assert.deepEqual(calls.opened, []);
  listeners.installed({ reason: 'install' });
  assert.deepEqual(calls.opened, ['welcome/welcome.html']);
});
