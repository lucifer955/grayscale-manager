const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load');

const { normalizePattern, matchesPattern, findSite } = load(['lib/sites.js'], ['normalizePattern', 'matchesPattern', 'findSite']);

test('cleans up what people type or paste', () => {
  assert.equal(normalizePattern(' https://www.YouTube.com/ '), 'youtube.com');
  assert.equal(normalizePattern('*.example.com'), 'example.com');
  assert.equal(normalizePattern('youtube.com/shorts/#top'), 'youtube.com/shorts');
  assert.equal(normalizePattern('localhost:8080'), 'localhost:8080');
});

test('refuses text that is not an address', () => {
  for (const text of ['', '   ', 'two words', 'user@example.com', null]) assert.equal(normalizePattern(text), '');
});

test('matches a site and its subdomains, but not lookalikes', () => {
  assert.ok(matchesPattern('https://example.com/a', 'example.com'));
  assert.ok(matchesPattern('https://m.example.com/', 'example.com'));
  assert.ok(!matchesPattern('https://notexample.com/', 'example.com'));
  assert.ok(!matchesPattern('https://example.com.evil.test/', 'example.com'));
});

test('matches a path only on its own site', () => {
  assert.ok(matchesPattern('https://www.youtube.com/shorts/abc', 'youtube.com/shorts'));
  assert.ok(!matchesPattern('https://www.youtube.com/watch', 'youtube.com/shorts'));
  assert.ok(!matchesPattern('https://other.test/youtube.com/shorts', 'youtube.com/shorts'));
});

test('ignores pages that belong to the browser', () => {
  assert.ok(!matchesPattern('about:config', 'config'));
  assert.ok(!matchesPattern('not a url', 'example.com'));
});

test('picks the most specific entry', () => {
  const sites = [{ pattern: 'youtube.com' }, { pattern: 'youtube.com/shorts' }];
  assert.equal(findSite(sites, 'https://youtube.com/shorts/abc').pattern, 'youtube.com/shorts');
  assert.equal(findSite(sites, 'https://youtube.com/watch').pattern, 'youtube.com');
  assert.equal(findSite(sites, 'https://example.com/'), null);
});
