// The rules for sites, colour breaks and the focus lock. These functions only change
// the state object they are given, so they can be tested without a browser.

const ASK_SECONDS = 10;
const ASK_EXPIRES = 2 * MINUTE;
const UNLOCK_WAIT = 5 * MINUTE;
const CHANGE_SECONDS = 30;
const UNDO_TIME = MINUTE;        // a site added by mistake can be removed at once

const OPTION_CHECKS = {
  level: value => Number.isInteger(value) && value >= 0 && value < LEVELS.length,
  wholePage: value => typeof value === 'boolean',
  blur: value => Number.isFinite(value) && value >= 0 && value <= 20,
  dimBright: value => typeof value === 'boolean',
  breakMinutes: value => Number.isInteger(value) && value >= 1 && value <= 30,
  breaksPerDay: value => Number.isInteger(value) && value >= 1 && value <= 10,
  breakWait: value => typeof value === 'boolean',
  breakReason: value => typeof value === 'boolean',
  pauseEnabled: value => typeof value === 'boolean',
  pauseFromVisit: value => Number.isInteger(value) && value >= 2 && value <= 50,
  lockMinutes: value => Number.isInteger(value) && value >= 15 && value <= 1440
};

// Changes that make colour easier to get have to wait.
const LOOSENS = {
  level: (from, to) => to < from,
  wholePage: (from, to) => from && !to,
  breakMinutes: (from, to) => to > from,
  breaksPerDay: (from, to) => to > from,
  breakWait: (from, to) => from && !to,
  breakReason: (from, to) => from && !to
};

function finishBreak(state, now) {
  if (!state.colourBreak) return;
  const minutes = Math.ceil((Math.min(now, state.colourBreak.until) - state.colourBreak.startedAt) / MINUTE);
  const saved = state.usage.day === today(now) ? state.usage.minutes : 0;
  state.usage = { day: today(now), minutes: saved + Math.max(0, minutes) };
  state.colourBreak = null;
}

function endLock(state) {
  state.lockStartedAt = null;
  state.lockedUntil = null;
  state.unlockAt = null;
}

// Applies anything that ran out while nobody was looking.
function settle(state, now) {
  if (state.colourBreak && now >= state.colourBreak.until) finishBreak(state, now);
  if (state.pendingBreak && now >= state.pendingBreak.readyAt + ASK_EXPIRES) state.pendingBreak = null;
  if (state.pendingChange && now >= state.pendingChange.readyAt + ASK_EXPIRES) state.pendingChange = null;
  if (state.lockedUntil && (now >= state.lockedUntil || (state.unlockAt && now >= state.unlockAt))) endLock(state);
}

function requireUnlocked(state, now) {
  if (isLocked(state, now)) throw new Error('Locked until ' + formatClock(state.lockedUntil) + '.');
}

function requireSite(state, pattern) {
  const site = state.patterns.find(entry => entry.pattern === pattern);
  if (!site) throw new Error('That site is not on your list.');
  return site;
}

function deleteSite(state, pattern, now) {
  if (state.colourBreak && state.colourBreak.pattern === pattern) finishBreak(state, now);
  state.patterns = state.patterns.filter(site => site.pattern !== pattern);
}

const ACTIONS = {
  settle() {},

  addSite(state, { pattern, name }, now) {
    const clean = normalizePattern(pattern);
    if (!clean) throw new Error('Enter a site address, like example.com.');
    if (state.patterns.some(site => normalizePattern(site.pattern) === clean)) {
      throw new Error('That site is already on your list.');
    }
    state.patterns.push({ name: String(name || '').trim() || clean, pattern: clean, dark: false, addedAt: now });
  },

  removeSite(state, { pattern }, now) {
    requireUnlocked(state, now);
    const site = requireSite(state, pattern);
    if (now - site.addedAt < UNDO_TIME) deleteSite(state, pattern, now);
    else state.pendingChange = { type: 'removeSite', pattern, readyAt: now + CHANGE_SECONDS * 1000 };
  },

  setDark(state, { pattern, dark }, now) {
    requireUnlocked(state, now);
    requireSite(state, pattern).dark = Boolean(dark);
  },

  setOption(state, { key, value }, now) {
    requireUnlocked(state, now);
    if (!Object.hasOwn(OPTION_CHECKS, key) || !OPTION_CHECKS[key](value)) throw new Error('That setting is not valid.');
    if (Object.hasOwn(LOOSENS, key) && LOOSENS[key](state[key], value)) {
      state.pendingChange = { type: 'setOption', key, value, readyAt: now + CHANGE_SECONDS * 1000 };
    } else {
      state[key] = value;
      if (state.pendingChange && state.pendingChange.key === key) state.pendingChange = null;
    }
  },

  confirmChange(state, _, now) {
    requireUnlocked(state, now);
    const change = state.pendingChange;
    if (!change || now < change.readyAt) throw new Error('Wait for the countdown first.');
    if (change.type === 'removeSite') deleteSite(state, change.pattern, now);
    else state[change.key] = change.value;
    state.pendingChange = null;
  },

  cancelChange(state) {
    state.pendingChange = null;
  },

  askBreak(state, { pattern }, now) {
    requireUnlocked(state, now);
    requireSite(state, pattern);
    if (Math.floor(minutesLeft(state, now)) < 1) throw new Error('No colour left today.');
    state.pendingBreak = { pattern, readyAt: now + (state.breakWait ? ASK_SECONDS * 1000 : 0) };
  },

  cancelAsk(state) {
    state.pendingBreak = null;
  },

  startBreak(state, { pattern, reason }, now) {
    requireUnlocked(state, now);
    requireSite(state, pattern);
    const pending = state.pendingBreak;
    if (!pending || pending.pattern !== pattern || now < pending.readyAt) throw new Error('Wait for the countdown first.');
    if (state.breakReason && !String(reason || '').trim()) throw new Error('Write a reason first.');
    finishBreak(state, now);
    const minutes = Math.min(state.breakMinutes, Math.floor(minutesLeft(state, now)));
    if (minutes < 1) throw new Error('No colour left today.');
    state.pendingBreak = null;
    state.colourBreak = { pattern, startedAt: now, until: now + minutes * MINUTE };
  },

  endBreak(state, _, now) {
    finishBreak(state, now);
  },

  lock(state, _, now) {
    requireUnlocked(state, now);
    if (!state.patterns.length) throw new Error('Add a site first.');
    finishBreak(state, now);
    state.pendingBreak = null;
    state.pendingChange = null;
    state.lockStartedAt = now;
    state.lockedUntil = now + state.lockMinutes * MINUTE;
    state.unlockAt = null;
  },

  emergencyUnlock(state, _, now) {
    if (isLocked(state, now) && !state.unlockAt) state.unlockAt = now + UNLOCK_WAIT;
  },

  cancelUnlock(state) {
    state.unlockAt = null;
  }
};
