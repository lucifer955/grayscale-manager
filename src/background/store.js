// Owns every change to saved state, so the popup and options page cannot
// get around the focus lock or the daily colour allowance.

// Changes run one at a time so two quick clicks cannot overwrite each other.
let queue = Promise.resolve();

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(error => console.error(error));
  return result;
}

function scheduleNext(state, now) {
  const times = [
    state.colourBreak && state.colourBreak.until,
    state.lockedUntil,
    state.unlockAt
  ].filter(time => time && time > now);
  if (times.length) browser.alarms.create('next', { when: Math.min(...times) });
  else browser.alarms.clear('next');
}

function perform(type, message = {}) {
  return enqueue(async () => {
    const state = await loadState();
    const before = JSON.stringify(state);
    const now = Date.now();
    settle(state, now);
    let error = null;
    try {
      ACTIONS[type](state, message, now);
    } catch (problem) {
      error = problem.message;
    }
    if (JSON.stringify(state) !== before) await browser.storage.local.set(state);
    scheduleNext(state, now);
    return { error };
  });
}

function changeStats(change) {
  return enqueue(async () => {
    const now = Date.now();
    const stats = await loadStats();
    const result = change(stats, now);
    const keep = new Set(lastDays(stats, now).map(day => day.key));
    Object.keys(stats).forEach(key => { if (!keep.has(key)) delete stats[key]; });
    await browser.storage.local.set({ stats });
    return result;
  });
}

// Version 1 had an on/off switch and a timer that brought colour back when it
// ended. Sites on the list are now always gray and a running timer becomes a lock.
function migrate() {
  return enqueue(async () => {
    const old = await browser.storage.local.get(['enabled', 'enabledUntil', 'blurEnabled', 'blurIntensity']);
    if (!Object.keys(old).length) return;
    const next = {};
    if (old.enabledUntil && old.enabledUntil > Date.now()) {
      next.lockStartedAt = Date.now();
      next.lockedUntil = old.enabledUntil;
    }
    if (old.blurEnabled && old.blurIntensity > 0) next.blur = old.blurIntensity > 3 ? 16 : old.blurIntensity > 1 ? 8 : 4;
    await browser.storage.local.set(next);
    await browser.storage.local.remove(['enabled', 'enabledUntil', 'blurEnabled', 'blurIntensity']);
  });
}
