const $ = id => document.getElementById(id);
const VIEWS = ['gray', 'ask', 'colour', 'new', 'locked', 'none'];

let state = null;
let stats = {};
let tabUrl = '';
let shownView = null;

async function send(type, message = {}) {
  const { error } = await browser.runtime.sendMessage({ type, ...message });
  $('error').textContent = error || '';
  state = await loadState();
  render();
  return !error;
}

function currentAddress() {
  try {
    const url = new URL(tabUrl);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.host.replace(/^www\./, '');
    const first = url.pathname.split('/')[1];
    return { host, path: first ? `${host}/${first}` : '' };
  } catch {
    return null;
  }
}

function pickView(site, address, now) {
  if (!address) return 'none';
  if (!site) return 'new';
  if (isLocked(state, now)) return 'locked';
  if (isBreakFor(state, site, now)) return 'colour';
  if (state.pendingBreak && state.pendingBreak.pattern === site.pattern) return 'ask';
  return 'gray';
}

function render() {
  const now = Date.now();
  const site = findSite(state.patterns, tabUrl);
  const address = currentAddress();
  const view = pickView(site, address, now);

  VIEWS.forEach(name => { $(`view-${name}`).hidden = name !== view; });
  document.body.classList.toggle('colour', view === 'colour');
  $('siteName').textContent = site ? site.pattern : address ? address.host : 'Grayscale Manager';

  const left = Math.ceil(minutesLeft(state, now));
  const leftText = left ? `${left} min of colour left today` : 'No colour left today';

  if (view === 'gray') {
    drawBars($('grayBars'), state, now);
    $('grayLeft').textContent = left ? `${left} min of colour left` : 'No colour left today';
    const here = siteToday(stats, site.pattern, now);
    $('todayHere').textContent = `${formatDuration(Math.floor(here.seconds / 60))} here, ${countVisits(here.visits)}`;
    [...$('levels').children].forEach((button, index) => button.setAttribute('aria-pressed', index === state.level));
    const change = state.pendingChange;
    const lowering = Boolean(change) && change.key === 'level' && now < change.readyAt + 2 * MINUTE;
    $('levelChange').hidden = !lowering;
    $('grayActions').hidden = lowering;
    if (lowering) {
      const name = index => $('levels').children[index].textContent;
      const seconds = Math.max(0, Math.ceil((change.readyAt - now) / 1000));
      $('levelTitle').textContent = `Go from ${name(state.level)} down to ${name(change.value)}?`;
      $('keepLevel').textContent = `Keep ${name(state.level)}`;
      $('confirmLevel').disabled = seconds > 0;
      $('confirmLevel').textContent = seconds ? `Change in ${seconds} s` : 'Change now';
    }
    $('dark').checked = site.dark;
    const minutes = Math.min(state.breakMinutes, Math.floor(minutesLeft(state, now)));
    $('askBreak').disabled = minutes < 1;
    $('askBreak').textContent = minutes < 1 ? 'More colour tomorrow' : `Take a ${minutes} minute colour break`;
    $('lockMinutes').value = String(state.lockMinutes);
  }

  if (view === 'ask') {
    const seconds = Math.max(0, Math.ceil((state.pendingBreak.readyAt - now) / 1000));
    const needsReason = state.breakReason && !$('reason').value.trim();
    $('reasonField').hidden = !state.breakReason;
    $('waitCount').textContent = seconds;
    $('waitText').textContent = seconds ? 'seconds to think it over'
      : needsReason ? 'Write a reason to go on.' : 'Still want it? Go ahead.';
    $('startBreak').disabled = seconds > 0 || needsReason;
    if (shownView !== 'ask' && state.breakReason) $('reason').focus();
  }

  if (view === 'colour') {
    const seconds = Math.max(0, Math.ceil((state.colourBreak.until - now) / 1000));
    $('clock').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('colourLeft').textContent = leftText;
    drawBars($('colourBars'), state, now);
  }

  if (view === 'new') {
    $('scopeHost').textContent = `All of ${address.host}`;
    $('scopePath').textContent = `Only ${address.path}`;
    $('scopePathRow').hidden = !address.path;
  }

  if (view === 'locked') {
    const total = state.lockedUntil - state.lockStartedAt;
    $('lockTitle').textContent = `Locked gray until ${formatClock(state.lockedUntil)}`;
    $('lockFill').style.width = `${Math.min(100, (state.lockedUntil - now) / total * 100)}%`;
    $('lockLeft').textContent = formatDuration((state.lockedUntil - now) / MINUTE);
    const unlockSeconds = state.unlockAt ? Math.max(0, Math.ceil((state.unlockAt - now) / 1000)) : 0;
    $('lockText').textContent = state.unlockAt
      ? `Unlocks in ${Math.floor(unlockSeconds / 60)}:${String(unlockSeconds % 60).padStart(2, '0')}. You can close this and come back.`
      : 'Colour breaks and settings are closed until then.';
    $('unlock').textContent = state.unlockAt ? 'Keep it locked' : 'Emergency unlock, 5 minute wait';
  }

  shownView = view;
}

$('settings').addEventListener('click', () => {
  browser.runtime.openOptionsPage();
  window.close();
});
[...$('levels').children].forEach((button, index) => {
  button.addEventListener('click', () => send('setOption', { key: 'level', value: index }));
});
$('keepLevel').addEventListener('click', () => send('cancelChange'));
$('confirmLevel').addEventListener('click', () => send('confirmChange'));
$('dark').addEventListener('change', () => {
  send('setDark', { pattern: findSite(state.patterns, tabUrl).pattern, dark: $('dark').checked });
});
$('askBreak').addEventListener('click', async () => {
  const { pattern } = findSite(state.patterns, tabUrl);
  $('reason').value = '';
  const asked = await send('askBreak', { pattern });
  // With no wait and no reason to give there is nothing to ask.
  if (asked && !state.breakWait && !state.breakReason) send('startBreak', { pattern });
});
$('reason').addEventListener('input', render);
$('stayGray').addEventListener('click', () => send('cancelAsk'));
$('startBreak').addEventListener('click', () => {
  send('startBreak', { pattern: findSite(state.patterns, tabUrl).pattern, reason: $('reason').value });
});
$('endBreak').addEventListener('click', () => send('endBreak'));
$('lockMinutes').addEventListener('change', () => send('setOption', { key: 'lockMinutes', value: Number($('lockMinutes').value) }));
$('lock').addEventListener('click', () => send('lock'));
$('unlock').addEventListener('click', () => send(state.unlockAt ? 'cancelUnlock' : 'emergencyUnlock'));
$('addSite').addEventListener('click', () => {
  const address = currentAddress();
  const wantsPath = document.querySelector('input[name="scope"]:checked').value === 'path';
  send('addSite', { pattern: wantsPath && address.path ? address.path : address.host });
});

browser.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  [state, stats] = await Promise.all([loadState(), loadStats()]);
  render();
});

(async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  tabUrl = (tab && tab.url) || '';
  // Draw from saved data first: the background script may need a moment to wake up.
  [state, stats] = await Promise.all([loadState(), loadStats()]);
  render();
  send('settle');
  setInterval(render, 1000);
})();
