// Prints the CHANGELOG.md section of one version: node .github/release-notes.js 2.2.0
const fs = require('node:fs');
const path = require('node:path');

const version = process.argv[2];
const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
const section = changelog.split(/^## /m).find(part => part.split('\n')[0].trim() === version);
const notes = section ? section.slice(section.indexOf('\n')).trim() : '';
if (!notes) {
  console.error(`CHANGELOG.md has no notes for ${version}.`);
  process.exit(1);
}
console.log(notes);
