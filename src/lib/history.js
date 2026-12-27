// Reads the time and visits of the last 7 days. background/visits.js writes them.

// Time and visits live under their own key:
// { day: { pattern: { seconds, visits, last, awaiting, log: [[startedAt, seconds]] } } }
async function loadStats() {
  const { stats } = await browser.storage.local.get({ stats: {} });
  return stats;
}

function siteToday(stats, pattern, now = Date.now()) {
  const sites = stats[today(now)];
  return (sites && sites[pattern]) || { seconds: 0, visits: 0, log: [] };
}

// The last 7 days, oldest first.
function lastDays(stats, now = Date.now()) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const key = today(date.getTime());
    const sites = stats[key] || {};
    return {
      key,
      label: index === 6 ? 'Today' : date.toLocaleDateString([], { weekday: 'short' }),
      sites,
      seconds: Object.values(sites).reduce((sum, site) => sum + site.seconds, 0)
    };
  });
}
