const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load');

const { DEFAULTS, ACTIONS, settle, minutesLeft, isLocked } = load(
  ['lib/state.js', 'lib/sites.js', 'lib/format.js', 'background/rules.js'],
  ['DEFAULTS', 'ACTIONS', 'settle', 'minutesLeft', 'isLocked']);

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const NOON = new Date(2026, 0, 15, 12).getTime();
const SITE = { pattern: 'example.com' };

function stateWithSite(changes = {}) {
  const state = { ...plain(DEFAULTS), ...changes };
  ACTIONS.addSite(state, SITE, NOON - 60 * MINUTE);
  return state;
}

test('adds a site once', () => {
  const state = stateWithSite();
  assert.equal(state.patterns.length, 1);
  assert.throws(() => ACTIONS.addSite(state, { pattern: 'https://www.example.com/' }, NOON), /already on your list/);
  assert.throws(() => ACTIONS.addSite(state, { pattern: 'not a site' }, NOON), /Enter a site address/);
});

test('a site just added can be removed at once, an older one has to wait', () => {
  const state = stateWithSite();
  ACTIONS.addSite(state, { pattern: 'mistake.com' }, NOON);
  ACTIONS.removeSite(state, { pattern: 'mistake.com' }, NOON + 10 * SECOND);
  assert.equal(state.patterns.length, 1);

  ACTIONS.removeSite(state, SITE, NOON);
  assert.equal(state.patterns.length, 1);
  assert.throws(() => ACTIONS.confirmChange(state, {}, NOON + 29 * SECOND), /countdown/);
  ACTIONS.confirmChange(state, {}, NOON + 30 * SECOND);
  assert.equal(state.patterns.length, 0);
});

test('a colour break needs the wait and a reason', () => {
  const state = stateWithSite();
  assert.throws(() => ACTIONS.startBreak(state, { ...SITE, reason: 'x' }, NOON), /countdown/);
  ACTIONS.askBreak(state, SITE, NOON);
  assert.throws(() => ACTIONS.startBreak(state, { ...SITE, reason: 'x' }, NOON + 9 * SECOND), /countdown/);
  assert.throws(() => ACTIONS.startBreak(state, { ...SITE, reason: ' ' }, NOON + 10 * SECOND), /reason/);
  ACTIONS.startBreak(state, { ...SITE, reason: 'a photo' }, NOON + 10 * SECOND);
  assert.equal(state.colourBreak.until, NOON + 10 * SECOND + 5 * MINUTE);
});

test('breaks use up the daily allowance, which returns the next day', () => {
  const state = stateWithSite();
  let now = NOON;
  for (let i = 0; i < 3; i += 1) {
    ACTIONS.askBreak(state, SITE, now);
    ACTIONS.startBreak(state, { ...SITE, reason: 'x' }, now + 10 * SECOND);
    now += 10 * MINUTE;
    settle(state, now);
    assert.equal(state.colourBreak, null);
  }
  assert.equal(minutesLeft(state, now), 0);
  assert.throws(() => ACTIONS.askBreak(state, SITE, now), /No colour left/);
  assert.equal(minutesLeft(state, now + 24 * 60 * MINUTE), 15);
});

test('the focus lock closes breaks and settings, but sites can still be added', () => {
  const state = stateWithSite();
  ACTIONS.lock(state, {}, NOON);
  assert.throws(() => ACTIONS.askBreak(state, SITE, NOON), /Locked/);
  assert.throws(() => ACTIONS.removeSite(state, SITE, NOON), /Locked/);
  assert.throws(() => ACTIONS.setOption(state, { key: 'blur', value: 0 }, NOON), /Locked/);
  ACTIONS.addSite(state, { pattern: 'other.com' }, NOON);
  settle(state, NOON + 60 * MINUTE);
  assert.equal(isLocked(state, NOON + 60 * MINUTE), false);
});

test('the emergency unlock takes 5 minutes', () => {
  const state = stateWithSite();
  ACTIONS.lock(state, {}, NOON);
  ACTIONS.emergencyUnlock(state, {}, NOON);
  settle(state, NOON + 5 * MINUTE - 1);
  assert.notEqual(state.lockedUntil, null);
  settle(state, NOON + 5 * MINUTE);
  assert.equal(state.lockedUntil, null);
});

test('settings that make colour easier to get have to wait, others do not', () => {
  const state = stateWithSite();
  ACTIONS.setOption(state, { key: 'breakMinutes', value: 10 }, NOON);
  assert.equal(state.breakMinutes, 5);
  ACTIONS.confirmChange(state, {}, NOON + 30 * SECOND);
  assert.equal(state.breakMinutes, 10);
  ACTIONS.setOption(state, { key: 'breakMinutes', value: 3 }, NOON);
  assert.equal(state.breakMinutes, 3);
});

test('refuses unknown settings and values out of range', () => {
  const state = stateWithSite();
  for (const [key, value] of [['patterns', []], ['toString', 1], ['level', 9], ['breakMinutes', '5'], ['dimBright', 1]]) {
    assert.throws(() => ACTIONS.setOption(state, { key, value }, NOON), /not valid/);
  }
});

test('going back from whole page gray has to wait, turning it on does not', () => {
  const state = stateWithSite();
  ACTIONS.setOption(state, { key: 'wholePage', value: true }, NOON);
  assert.equal(state.wholePage, true);
  ACTIONS.setOption(state, { key: 'wholePage', value: false }, NOON);
  assert.equal(state.wholePage, true);
  ACTIONS.confirmChange(state, {}, NOON + 30 * SECOND);
  assert.equal(state.wholePage, false);
});
