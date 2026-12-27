const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load');

const { DEFAULTS, buildCSS } = load(['lib/state.js', 'content/effects.js'], ['DEFAULTS', 'buildCSS']);
const css = ({ site = {}, state = {}, pageIsDark = false } = {}) =>
  buildCSS({ pattern: 'a.com', dark: false, ...site }, { ...plain(DEFAULTS), ...state }, pageIsDark);
const onBreak = { colourBreak: { pattern: 'a.com', startedAt: 0, until: Date.now() + 60000 } };

test('uses the chosen gray strength', () => {
  assert.match(css(), /rgb\(128 128 128 \/ 100%\)/);
  assert.match(css({ state: { level: 0 } }), /rgb\(128 128 128 \/ 40%\)/);
});

test('adds nothing to a plain page during a colour break', () => {
  assert.equal(css({ state: onBreak }), '');
  assert.equal(css({ state: { ...onBreak, blur: 8 } }), '');
});

test('flips a bright page for Dark page, but never one that is already dark', () => {
  assert.match(css({ site: { dark: true } }), /html \{ filter: invert\(1\) grayscale\(100%\)/);
  assert.doesNotMatch(css({ site: { dark: true }, pageIsDark: true }), /invert/);
});

test('dims bright pages only', () => {
  assert.match(css({ state: { dimBright: true } }), /html \{ filter: brightness\(0\.85\)/);
  assert.doesNotMatch(css({ state: { dimBright: true }, pageIsDark: true }), /brightness/);
});

test('blurs pictures', () => {
  assert.match(css({ state: { blur: 8 } }), /:is\(img, video, svg image\) \{ filter: blur\(8px\)/);
});
