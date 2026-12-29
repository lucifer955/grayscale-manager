const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load');

const { DEFAULTS, buildCSS, pageEffects, recolours } = load(['lib/state.js', 'content/effects.js'], ['DEFAULTS', 'buildCSS', 'pageEffects', 'recolours']);
const css = ({ site = {}, state = {}, pageIsDark = false } = {}) =>
  buildCSS({ pattern: 'a.com', dark: false, ...site }, { ...plain(DEFAULTS), ...state }, pageIsDark);
const onBreak = { colourBreak: { pattern: 'a.com', startedAt: 0, until: Date.now() + 60000 } };

const LAYER = /mix-blend-mode: saturation/;
const PAGE_FILTER = /(^|\n)html \{ filter/;

test('grays the parts of a page without covering all of it', () => {
  assert.match(css(), /img, video.*\{ filter: grayscale\(100%\)/);
  assert.match(css({ state: { level: 0 } }), /grayscale\(40%\)/);
  assert.doesNotMatch(css(), LAYER);
  assert.doesNotMatch(css(), PAGE_FILTER);
});

test('grays the whole page when asked', () => {
  assert.match(css({ state: { wholePage: true } }), LAYER);
  assert.match(css({ state: { wholePage: true, level: 0 } }), /rgb\(128 128 128 \/ 40%\)/);
  assert.equal(css({ state: { ...onBreak, wholePage: true } }), '');
});

test('adds nothing to a plain page during a colour break', () => {
  assert.equal(css({ state: onBreak }), '');
  assert.equal(css({ state: { ...onBreak, blur: 8 } }), '');
});

test('flips a bright page for Dark page, but never one that is already dark', () => {
  assert.match(css({ site: { dark: true } }), /button[^{]*\{ filter: invert\(1\) grayscale\(100%\)/);
  assert.doesNotMatch(css({ site: { dark: true }, pageIsDark: true }), /invert/);
});

test('dims bright pages only', () => {
  assert.match(css({ state: { dimBright: true } }), /html::before[^}]*rgb\(0 0 0 \/ 15%\)/);
  assert.doesNotMatch(css({ state: { dimBright: true } }), PAGE_FILTER);
  assert.doesNotMatch(css({ state: { dimBright: true }, pageIsDark: true }), /html::before/);
});

test('blurs pictures', () => {
  assert.match(css({ state: { blur: 8 } }), /svg image[^{]*\{ filter: grayscale\(100%\) blur\(8px\)/);
  assert.match(css({ site: { dark: true }, state: { blur: 8 } }), /svg image[^{]*\{ filter: brightness\(0\.8\) grayscale\(100%\) blur\(8px\)/);
});

test('Dark page recolours instead of filtering the page', () => {
  const effects = (site, state = {}, dark = false) =>
    pageEffects({ pattern: 'a.com', ...site }, { ...plain(DEFAULTS), ...state }, dark);
  assert.equal(effects({ dark: true }).flip, true);
  assert.equal(effects({ dark: true }, {}, true).flip, false);
  assert.equal(effects({ dark: true }, onBreak).gray, 0);
  assert.equal(recolours(effects({ dark: true }, onBreak)), true);
  assert.equal(recolours(effects({ dark: false }, onBreak)), false);
  assert.equal(recolours(effects({ dark: false }, { wholePage: true })), false);
  assert.doesNotMatch(css({ site: { dark: true } }), PAGE_FILTER);
  assert.doesNotMatch(css({ site: { dark: true }, state: onBreak }), PAGE_FILTER);
});
