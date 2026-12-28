// The saved state: its defaults, how it is loaded and what it means right now.

const DEFAULTS = {
  patterns: [],          // [{ name, pattern, dark, addedAt }]
  level: 3,              // index into LEVELS
  wholePage: false,      // cover the page instead of graying each part of it
  blur: 0,               // picture blur in px
  dimBright: false,
  breakMinutes: 5,
  breaksPerDay: 3,
  breakWait: true,
  breakReason: true,
  pauseEnabled: true,
  pauseFromVisit: 5,
  lockMinutes: 60,
  lockStartedAt: null,
  lockedUntil: null,
  unlockAt: null,        // set while an emergency unlock is waiting
  pendingBreak: null,    // { pattern, readyAt }
  pendingChange: null,   // { type, readyAt, ... } a loosening change waiting to be confirmed
  colourBreak: null,     // { pattern, startedAt, until }
  usage: { day: '', minutes: 0 }
};

const LEVELS = [40, 60, 80, 100];
const MINUTE = 60 * 1000;

function today(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function allowance(state) {
  return state.breakMinutes * state.breaksPerDay;
}

function minutesUsed(state, now = Date.now()) {
  const saved = state.usage.day === today(now) ? state.usage.minutes : 0;
  const running = state.colourBreak
    ? (Math.min(now, state.colourBreak.until) - state.colourBreak.startedAt) / MINUTE
    : 0;
  return saved + running;
}

function minutesLeft(state, now = Date.now()) {
  return Math.max(0, allowance(state) - minutesUsed(state, now));
}

function isLocked(state, now = Date.now()) {
  return Boolean(state.lockedUntil && now < state.lockedUntil);
}

function isBreakFor(state, site, now = Date.now()) {
  const current = state.colourBreak;
  return Boolean(site && current && current.pattern === site.pattern && now < current.until);
}

async function loadState() {
  const state = await browser.storage.local.get(DEFAULTS);
  state.patterns = (Array.isArray(state.patterns) ? state.patterns : [])
    .map(entry => (typeof entry === 'string' ? { name: entry, pattern: entry } : entry))
    .filter(entry => entry && entry.pattern)
    .map(entry => ({ name: entry.name || entry.pattern, pattern: entry.pattern, dark: Boolean(entry.dark), addedAt: entry.addedAt || 0 }));
  return state;
}
