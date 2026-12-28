const $ = id => document.getElementById(id);
const PRESETS = [
  ['Instagram', 'instagram.com'], ['TikTok', 'tiktok.com'], ['YouTube', 'youtube.com'], ['Facebook', 'facebook.com'],
  ['X', 'x.com'], ['Reddit', 'reddit.com']
];
const SELECTS = ['blur', 'breakMinutes', 'breaksPerDay', 'pauseFromVisit', 'lockMinutes'];
const CHECKBOXES = ['wholePage', 'dimBright', 'breakWait', 'breakReason', 'pauseEnabled'];

let state = null;
let stats = {};

async function send(type, message = {}) {
  const { error } = await browser.runtime.sendMessage({ type, ...message });
  $('error').textContent = error || '';
  state = await loadState();
  render();
  return !error;
}

const minutesText = seconds => formatDuration(Math.floor(seconds / 60));

function timeCell(seconds, most) {
  const cell = document.createElement('td');
  const box = document.createElement('div');
  box.className = 'time';
  const track = document.createElement('div');
  const bar = document.createElement('i');
  bar.style.width = `${most ? seconds / most * 100 : 0}%`;
  track.append(bar);
  const text = document.createElement('span');
  text.textContent = minutesText(seconds);
  box.append(track, text);
  cell.append(box);
  return cell;
}

function siteRow(site, locked, seconds, most) {
  const row = document.createElement('tr');

  const name = document.createElement('th');
  name.scope = 'row';
  const title = document.createElement('strong');
  title.textContent = site.name;
  name.append(title);
  if (site.name !== site.pattern) {
    const pattern = document.createElement('div');
    pattern.className = 'pattern';
    pattern.textContent = site.pattern;
    name.append(pattern);
  }

  const dark = document.createElement('input');
  dark.type = 'checkbox';
  dark.setAttribute('role', 'switch');
  dark.checked = site.dark;
  dark.disabled = locked;
  dark.setAttribute('aria-label', `Dark page for ${site.name}`);
  dark.addEventListener('change', () => send('setDark', { pattern: site.pattern, dark: dark.checked }));
  const darkCell = document.createElement('td');
  darkCell.append(dark);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove';
  remove.textContent = 'Remove';
  remove.disabled = locked;
  remove.setAttribute('aria-label', `Remove ${site.name}`);
  remove.addEventListener('click', () => send('removeSite', { pattern: site.pattern }));
  const removeCell = document.createElement('td');
  removeCell.append(remove);

  row.append(name, darkCell, timeCell(seconds, most), removeCell);
  return row;
}

// Rebuilding the list would drop keyboard focus, so only do it when it changed.
let listKey = '';
function renderSites(locked) {
  const days = lastDays(stats);
  const totals = state.patterns.map(site =>
    days.reduce((sum, day) => sum + (day.sites[site.pattern] ? day.sites[site.pattern].seconds : 0), 0));
  const most = Math.max(0, ...totals);
  const key = JSON.stringify([state.patterns, locked, totals.map(minutesText)]);
  if (key === listKey) return;
  listKey = key;

  $('sites').replaceChildren(...state.patterns.map((site, index) => siteRow(site, locked, totals[index], most)));
  $('empty').hidden = state.patterns.length > 0;
  $('presets').replaceChildren(...PRESETS
    .filter(([, pattern]) => !state.patterns.some(site => normalizePattern(site.pattern) === pattern))
    .map(([name, pattern]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `Add ${name}`;
      button.addEventListener('click', () => send('addSite', { name, pattern }));
      return button;
    }));
}

let weekKey = '';
function renderWeek() {
  const days = lastDays(stats);
  const total = days.reduce((sum, day) => sum + day.seconds, 0);
  $('title').textContent = total >= 60 ? `${minutesText(total)} on your gray sites` : 'No time on gray sites yet';
  $('clearHistory').hidden = !total;
  const minutes = days.map(day => Math.floor(day.seconds / 60));
  const key = JSON.stringify([days.map(day => day.key), minutes]);
  if (key === weekKey) return;
  weekKey = key;
  const most = Math.max(1, ...minutes);
  $('week').setAttribute('aria-label', `Minutes a day: ${days.map((day, index) => `${day.label} ${minutes[index]}`).join(', ')}`);
  $('week').replaceChildren(...days.map((day, index) => {
    const column = document.createElement('div');
    const value = document.createElement('span');
    value.textContent = minutes[index];
    const bar = document.createElement('i');
    bar.style.height = `${Math.max(2, minutes[index] / most * 110)}px`;
    const label = document.createElement('span');
    label.textContent = day.label;
    column.append(value, bar, label);
    return column;
  }));
}

function describeChange(change) {
  if (change.type === 'removeSite') return { title: `Remove ${change.pattern}?`, text: 'It will open in full colour again.', go: 'Remove' };
  const titles = {
    level: 'Make sites less gray?',
    wholePage: 'Stop graying the whole page?',
    breakMinutes: `Make colour breaks ${change.value} minutes long?`,
    breaksPerDay: `Allow ${change.value} colour breaks a day?`,
    breakWait: 'Stop waiting before colour breaks?',
    breakReason: 'Stop asking for a reason?'
  };
  return { title: titles[change.key], text: 'This makes colour easier to get.', go: 'Change' };
}

function renderPending(now) {
  const change = state.pendingChange;
  const waiting = Boolean(change) && now < change.readyAt + 2 * MINUTE;
  $('pending').hidden = !waiting;
  if (!waiting) return;
  const { title, text, go } = describeChange(change);
  const seconds = Math.max(0, Math.ceil((change.readyAt - now) / 1000));
  $('pendingTitle').textContent = title;
  $('pendingText').textContent = text;
  $('confirmChange').disabled = seconds > 0;
  $('confirmChange').textContent = seconds ? `${go} in ${seconds} s` : `${go} now`;
}

function render() {
  const now = Date.now();
  const locked = isLocked(state, now);
  const left = Math.ceil(minutesLeft(state, now));

  renderWeek();
  renderPending(now);
  $('colourLeft').textContent = left ? `${left} min of colour left today.` : 'No colour left today.';
  $('lockNotice').hidden = !locked;
  if (locked) $('lockNotice').textContent = `Locked gray until ${formatClock(state.lockedUntil)}. You can still add sites.`;
  document.querySelectorAll('[data-locks]').forEach(fieldset => { fieldset.disabled = locked; });

  renderSites(locked);
  SELECTS.forEach(id => { $(id).value = String(state[id]); });
  CHECKBOXES.forEach(id => { $(id).checked = state[id]; });
}

SELECTS.forEach(id => $(id).addEventListener('change', () => send('setOption', { key: id, value: Number($(id).value) })));
CHECKBOXES.forEach(id => $(id).addEventListener('change', () => send('setOption', { key: id, value: $(id).checked })));
$('cancelChange').addEventListener('click', () => send('cancelChange'));
$('confirmChange').addEventListener('click', () => send('confirmChange'));
$('clearHistory').addEventListener('click', () => send('clearHistory'));
$('lock').addEventListener('click', () => send('lock'));
$('addForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (await send('addSite', { pattern: $('address').value })) $('address').value = '';
});

browser.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  [state, stats] = await Promise.all([loadState(), loadStats()]);
  render();
});

Promise.all([loadState(), loadStats()]).then(saved => {
  [state, stats] = saved;
  render();
  send('settle');

  // An open dropdown must not be reset, so only the moving parts tick.
  setInterval(() => {
    if (!document.activeElement || document.activeElement.tagName !== 'SELECT') render();
  }, 1000);
});
