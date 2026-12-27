// Counts the time a gray site is in front of someone and reports it to the background script.

const TICK = 5000;
const SEND_AFTER = 15000;
const IDLE_AFTER = 5 * 60 * 1000;
let followed = null;       // the list entry this page counts towards
let unsent = 0;
let lastTick = 0;
let wasActive = false;
let lastInput = Date.now();
const hasAttention = () => document.visibilityState === 'visible' && document.hasFocus();

function isActive() {
  if (!followed || pauseHost || !hasAttention()) return false;
  return Date.now() - lastInput < IDLE_AFTER || [...document.querySelectorAll('video')].some(video => !video.paused);
}

function send(message) {
  return browser.runtime.sendMessage(message).catch(() => ({}));
}

function sendTime() {
  if (followed && unsent > 0) send({ type: 'activity', pattern: followed, seconds: unsent / 1000 });
  unsent = 0;
}

function tick() {
  const now = Date.now();
  // The cap keeps a sleeping computer from counting as hours on a site.
  if (wasActive) unsent += Math.min(now - lastTick, TICK * 2);
  lastTick = now;
  wasActive = isActive();
  if (unsent >= SEND_AFTER) sendTime();
}

async function arrive() {
  if (!followed || !hasAttention()) return;
  const pattern = followed;
  const reply = await send({ type: 'arrive', pattern });
  if (pattern !== followed) return;
  if (reply && reply.pause) showPause(reply);
  else hidePause();
}

function followSite(pattern) {
  if (pattern === followed) return;
  tick();
  sendTime();
  followed = pattern;
  wasActive = isActive();
  if (pattern) arrive();
  else if (pauseHost) hidePause();
}

function attentionChanged() {
  tick();
  if (hasAttention()) arrive();
  else sendTime();
}

setInterval(tick, TICK);
document.addEventListener('visibilitychange', attentionChanged);
window.addEventListener('focus', attentionChanged);
window.addEventListener('blur', attentionChanged);
window.addEventListener('pagehide', () => { tick(); sendTime(); wasActive = false; });

['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(type => {
  window.addEventListener(type, () => { lastInput = Date.now(); }, { capture: true, passive: true });
});
