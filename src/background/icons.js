// The toolbar icon of each tab.

function iconFor(state, url) {
  const site = findSite(state.patterns, url || '');
  if (!site) return { icon: 'app', title: 'Grayscale Manager' };
  if (isLocked(state)) return { icon: 'locked', title: `Locked gray until ${formatClock(state.lockedUntil)}` };
  if (isBreakFor(state, site)) return { icon: 'colour', title: 'Colour break is on' };
  return { icon: 'gray', title: `${site.name} is gray` };
}

async function updateIcon(tab, state) {
  const { icon, title } = iconFor(state, tab.url);
  try {
    await browser.browserAction.setTitle({ tabId: tab.id, title });
    // Firefox for Android has no toolbar icon to change.
    if (browser.browserAction.setIcon) await browser.browserAction.setIcon({ tabId: tab.id, path: `icons/toolbar-${icon}.svg` });
  } catch {
    // The tab closed in the meantime.
  }
}

async function updateAllIcons() {
  const [state, tabs] = await Promise.all([loadState(), browser.tabs.query({})]);
  await Promise.all(tabs.map(tab => updateIcon(tab, state)));
}
