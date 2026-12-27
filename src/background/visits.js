// Counts visits and time, as reported by the pages on the list.

const VISIT_GAP = 2 * MINUTE;    // coming back after this long counts as a new visit

function openEntry(stats, pattern, now) {
  const sites = stats[today(now)] || (stats[today(now)] = {});
  return sites[pattern] || (sites[pattern] = { seconds: 0, visits: 0, last: 0, awaiting: false, log: [] });
}

function startVisit(entry, now) {
  entry.visits += 1;
  entry.log.push([now, 0]);
}

// Messages from pages on the list: when someone arrives and how long they stay.
const PAGE_ACTIONS = {
  async arrive({ pattern }) {
    const state = await loadState();
    return changeStats((stats, now) => {
      const entry = openEntry(stats, pattern, now);
      const pauses = state.pauseEnabled && !isBreakFor(state, { pattern }, now);
      if (now - entry.last > VISIT_GAP) {
        startVisit(entry, now);
        entry.awaiting = pauses && entry.visits >= state.pauseFromVisit;
      }
      entry.last = now;
      if (!entry.awaiting || !pauses) return { pause: false };
      return { pause: true, visits: entry.visits, seconds: entry.seconds, log: entry.log };
    });
  },

  activity({ pattern, seconds }) {
    const spent = Math.max(0, Math.min(60, Number(seconds) || 0));
    return changeStats((stats, now) => {
      const entry = openEntry(stats, pattern, now);
      if (!entry.visits) startVisit(entry, now); // still here after midnight
      entry.seconds += spent;
      entry.log[entry.log.length - 1][1] += spent;
      entry.last = now;
    });
  },

  continueVisit({ pattern }) {
    return changeStats((stats, now) => {
      const entry = openEntry(stats, pattern, now);
      entry.awaiting = false;
      entry.last = now;
    });
  },

  closeTab(_, tab) {
    return browser.tabs.remove(tab.id);
  }
};

async function fromPage(message, tab) {
  // Private windows leave no history.
  if (!tab || (tab.incognito && message.type !== 'closeTab')) return { pause: false };
  const { patterns } = await loadState();
  if (message.type !== 'closeTab' && !patterns.some(site => site.pattern === message.pattern)) return { pause: false };
  return PAGE_ACTIONS[message.type](message, tab);
}
