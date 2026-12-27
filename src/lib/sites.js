// Site addresses: cleaning up what people type and matching it against a page.

// Turns what a person types or pastes into "host/path", or '' if it is not an address.
function normalizePattern(text) {
  let value = String(text || '').trim().toLowerCase();
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^\*\./, '').replace(/^www\./, '');
  value = value.replace(/#.*$/, '').replace(/\/+$/, '');
  if (!value || /\s/.test(value)) return '';
  if (value.startsWith('/')) return value;
  try {
    const url = new URL(`http://${value}`);
    return url.hostname && !url.username ? value : '';
  } catch {
    return '';
  }
}

function matchesPattern(url, pattern) {
  const normalized = normalizePattern(pattern);
  if (!normalized) return false;
  let current;
  try {
    current = new URL(url);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(current.protocol)) return false;

  const slash = normalized.indexOf('/');
  const host = slash === -1 ? normalized : normalized.slice(0, slash);
  const path = slash === -1 ? '' : normalized.slice(slash);
  const currentHost = host.includes(':') ? current.host : current.hostname;
  const hostMatches = !host || currentHost === host || currentHost.endsWith(`.${host}`);
  return hostMatches && (current.pathname + current.search).toLowerCase().startsWith(path);
}

// The most specific matching entry wins.
function findSite(patterns, url) {
  return patterns
    .filter(site => matchesPattern(url, site.pattern))
    .sort((a, b) => b.pattern.length - a.pattern.length)[0] || null;
}
