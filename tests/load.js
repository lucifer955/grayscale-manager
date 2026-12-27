// The extension's files are plain scripts that share one scope, as they do in
// the browser. This loads some of them into a sandbox and returns the names asked for.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = path.join(__dirname, '..', 'src');
const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));

function load(files, names, globals = {}) {
  const context = vm.createContext({ URL, console, setTimeout, clearTimeout, ...globals });
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(SRC, file), 'utf8'), context, { filename: file });
  return vm.runInContext(`({ ${names.join(', ')} })`, context);
}

// Objects made in the sandbox have other prototypes, which deepEqual minds.
const plain = value => JSON.parse(JSON.stringify(value));

module.exports = { load, manifest, plain, SRC };
