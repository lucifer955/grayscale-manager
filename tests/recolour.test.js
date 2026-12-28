const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const { grayColour, grayColours } = load(
  ['lib/state.js', 'content/effects.js', 'content/recolour.js'], ['grayColour', 'grayColours']);

test('turns a colour into the gray a filter would give', () => {
  assert.equal(grayColour('rgb(255, 0, 0)', 1), 'rgb(54 54 54 / 1)');
  assert.equal(grayColour('rgba(0, 119, 255, 0.5)', 1), 'rgb(104 104 104 / 0.5)');
  assert.equal(grayColour('rgb(255, 0, 0)', 0.4), 'rgb(175 22 22 / 1)');
});

test('leaves grays and see-through colours alone', () => {
  for (const colour of ['rgb(20, 20, 20)', 'rgba(0, 0, 0, 0)', 'rgba(255, 0, 0, 0)', 'oklch(0.5 0 none)', 'none']) {
    assert.equal(grayColour(colour, 1), colour);
  }
});

test('understands newer ways to write colours', () => {
  assert.equal(grayColour('oklch(0.6 0.2 250)', 1), 'oklch(0.6 0 250)');
  assert.equal(grayColour('oklab(0.6 0.1 -0.1 / 0.5)', 0.5), 'oklab(0.6 0.05 -0.05 / 0.5)');
  assert.equal(grayColour('color(srgb 1 0 0)', 1), 'color(srgb 0.2126 0.2126 0.2126)');
});

test('changes the colours inside gradients and shadows, but not pictures', () => {
  assert.equal(grayColours('linear-gradient(90deg, rgb(255, 0, 0) 0%, rgb(9, 9, 9) 100%)', 1),
    'linear-gradient(90deg, rgb(54 54 54 / 1) 0%, rgb(9, 9, 9) 100%)');
  assert.equal(grayColours('rgb(255, 0, 0) 0px 1px 2px 0px', 1), 'rgb(54 54 54 / 1) 0px 1px 2px 0px');
  assert.equal(grayColours('url("a.png")', 1), 'url("a.png")');
});
