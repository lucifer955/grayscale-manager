// Catches files that were moved or renamed without updating what points at them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { manifest, SRC } = require('./load');

const exists = file => fs.existsSync(path.join(SRC, file));

test('every file named in the manifest exists', () => {
  const files = [
    ...manifest.background.scripts,
    ...manifest.content_scripts.flatMap(entry => entry.js),
    ...Object.values(manifest.icons),
    manifest.browser_action.default_icon,
    manifest.browser_action.default_popup,
    manifest.options_ui.page
  ];
  for (const file of files) assert.ok(exists(file), file);
});

test('every file used by the pages exists', () => {
  for (const page of ['popup', 'options', 'welcome']) {
    const html = fs.readFileSync(path.join(SRC, page, `${page}.html`), 'utf8');
    const used = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
    assert.ok(used.length);
    for (const file of used) assert.ok(exists(path.join(page, file)), `${page}: ${file}`);
  }
});

test('every toolbar icon exists', () => {
  for (const name of ['app', 'gray', 'colour', 'locked']) assert.ok(exists(`icons/toolbar-${name}.svg`), name);
});

test('every file used by the website exists', () => {
  const docs = path.join(SRC, '..', 'docs');
  const html = fs.readFileSync(path.join(docs, 'index.html'), 'utf8');
  const used = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]).filter(file => !file.startsWith('https:'));
  assert.ok(used.length);
  for (const file of used) assert.ok(fs.existsSync(path.join(docs, file)), file);
});
