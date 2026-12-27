// Connects browser events to the rules, the visit history and the toolbar icons.

browser.runtime.onMessage.addListener((message, sender) => {
  if (message && Object.hasOwn(PAGE_ACTIONS, message.type)) return fromPage(message, sender.tab);
  if (message && message.type === 'clearHistory') return browser.storage.local.remove('stats').then(() => ({ error: null }));
  if (message && Object.hasOwn(ACTIONS, message.type)) return perform(message.type, message);
  return undefined;
});

// Only for new installs. Updates keep the list they have.
browser.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') browser.tabs.create({ url: browser.runtime.getURL('welcome/welcome.html') });
});

browser.alarms.onAlarm.addListener(() => perform('settle'));

browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some(key => key !== 'stats')) updateAllIcons();
});

// Sites like YouTube change address without loading a new page, so tell the
// page to check its rules again whenever the address changes.
browser.tabs.onUpdated.addListener(async (tabId, change, tab) => {
  if (!change.url && change.status !== 'complete') return;
  updateIcon(tab, await loadState());
  if (change.url) browser.tabs.sendMessage(tabId, { type: 'addressChanged' }).catch(() => {});
});

migrate().then(() => perform('settle')).then(updateAllIcons);
