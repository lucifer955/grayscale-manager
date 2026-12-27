// Times and counts as text.

function formatClock(time) {
  const options = { hour: 'numeric', minute: '2-digit' };
  if (today(time) !== today()) options.weekday = 'short';
  return new Date(time).toLocaleTimeString([], options);
}

function countVisits(visits) {
  return `${visits} ${visits === 1 ? 'visit' : 'visits'}`;
}

function formatDuration(minutes) {
  const total = Math.max(0, Math.ceil(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
