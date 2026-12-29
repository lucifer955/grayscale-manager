const test = require('node:test');
const assert = require('node:assert/strict');
const { load, plain } = require('./load');

const fresh = () => load(
  ['lib/state.js', 'content/effects.js', 'content/recolour.js'],
  ['changeColour', 'changeColours', 'originalColour', 'readColour']);
const { changeColour, changeColours } = fresh();

test('turns a colour into the gray a filter would give', () => {
  assert.equal(changeColour('rgb(255, 0, 0)', 1, false), 'color(srgb 0.2126 0.2126 0.2126)');
  assert.equal(changeColour('rgba(0, 0, 255, 0.5)', 1, false), 'color(srgb 0.0722 0.0722 0.0722 / 0.5)');
  assert.equal(fresh().changeColour('rgb(255, 0, 0)', 0.4, false), 'color(srgb 0.685 0.085 0.085)');
});

test('leaves grays and see-through colours alone', () => {
  for (const colour of ['rgb(20, 20, 20)', 'rgba(0, 0, 0, 0)', 'rgba(255, 0, 0, 0)', 'oklch(0.5 0 none)', 'none']) {
    assert.equal(changeColour(colour, 1, false), colour);
  }
});

test('flips light and dark', () => {
  assert.equal(changeColour('rgb(255, 255, 255)', 1, true), 'color(srgb 0 0 0)');
  assert.equal(changeColour('rgb(0, 0, 0)', 1, true), 'color(srgb 1 1 1)');
  assert.equal(changeColour('rgba(255, 0, 0, 0)', 1, true), 'rgba(255, 0, 0, 0)');
});

test('never changes a colour twice, so inherited colours stay flipped', () => {
  const { changeColour: change, originalColour } = fresh();
  const white = change('rgb(0, 0, 0)', 1, true);
  assert.equal(change(white, 1, true), white);
  assert.equal(originalColour(white), 'rgb(0, 0, 0)');
  assert.equal(change(white, 1, false), 'rgb(0, 0, 0)'); // text on a photo goes back
  const soft = change('rgb(255, 0, 0)', 0.4, false);
  assert.equal(change(soft, 0.4, false), soft);
  // The page's own white is not mistaken for ours.
  assert.equal(change('rgb(255, 255, 255)', 1, true), 'color(srgb 0 0 0)');
});

test('reads newer ways to write colours', () => {
  const near = (text, rgb) => plain(fresh().readColour(text)).rgb.forEach((value, index) =>
    assert.ok(Math.abs(value - rgb[index]) < 0.01, `${text}: ${value} is not ${rgb[index]}`));
  near('oklch(0.627955 0.257683 29.2339)', [1, 0, 0]);
  near('oklab(0.519752 -0.140303 0.107676)', [0, 0.502, 0]);
  near('lab(54.2905 80.8049 69.891)', [1, 0, 0]);
  near('lch(29.5683 131.201 301.364)', [0, 0, 1]);
  near('color(srgb 0.1 0.2 0.3 / 0.5)', [0.1, 0.2, 0.3]);
});

test('changes the colours inside gradients and shadows, but not pictures', () => {
  assert.equal(changeColours('linear-gradient(90deg, rgb(255, 0, 0) 0%, rgb(9, 9, 9) 100%)', 1, false),
    'linear-gradient(90deg, color(srgb 0.2126 0.2126 0.2126) 0%, rgb(9, 9, 9) 100%)');
  assert.equal(changeColours('url("a.png")', 1, true), 'url("a.png")');
});
