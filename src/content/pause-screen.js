// The screen that asks if you meant to open the site.

const PAUSE_SCREEN_CSS = `
  :host { all: initial !important; }
  .screen {
    position: fixed; inset: 0; z-index: 2147483647; box-sizing: border-box; overflow: auto;
    display: flex; flex-direction: column; justify-content: space-between; gap: 36px;
    padding: clamp(24px, 6vh, 56px) max(5vw, 16px);
    background: #111; color: #fff; font: 17px/1.45 system-ui, sans-serif; text-align: left;
  }
  .site { font-weight: 600; }
  h1 { margin: 0; max-width: 12em; font-size: clamp(40px, 7vw, 88px); line-height: 1; font-weight: 800; letter-spacing: -0.03em; }
  p { margin: 16px 0 0; font-size: 20px; color: #cfcfcf; }
  .chart { position: relative; height: clamp(90px, 22vh, 200px); border-bottom: 2px solid #fff; }
  .chart i { position: absolute; bottom: 0; width: max(6px, 0.9%); border-radius: 3px 3px 0 0; background: #8c8c8c; }
  .chart .now { background: #ffd21f; }
  .axis { display: flex; justify-content: space-between; padding-top: 10px; font-size: 15px; color: #cfcfcf; }
  .buttons { display: flex; flex-wrap: wrap; gap: 12px; }
  button {
    min-height: 56px; padding: 0 28px; border: 1.5px solid #fff; border-radius: 8px; cursor: pointer;
    background: transparent; color: #fff; font: 700 18px system-ui, sans-serif;
  }
  .main { background: #fff; color: #111; }
  button:focus-visible { outline: 3px solid #1f8fe8; outline-offset: 3px; }
`;

let pauseHost = null;
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const DAY = 24 * 60 * 60 * 1000;

function ordinal(number) {
  if (ORDINALS[number]) return ORDINALS[number];
  const tens = number % 100;
  const suffix = tens > 10 && tens < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][number % 10] || 'th';
  return `${number}${suffix}`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function stopMedia() {
  document.querySelectorAll('video, audio').forEach(media => media.pause());
}

function onPlay(event) {
  if (pauseHost && event.target.pause) event.target.pause();
}

function showPause({ visits, seconds, log }) {
  if (pauseHost) return;
  pauseHost = document.createElement('div');
  pauseHost.id = 'grayscale-pause-screen';
  const root = pauseHost.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = PAUSE_SCREEN_CSS;

  const screen = element('div', 'screen');
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-modal', 'true');
  screen.setAttribute('aria-labelledby', 'title');

  const title = element('h1', '', `This is your ${ordinal(visits)} visit today`);
  title.id = 'title';
  const words = element('div', 'words');
  words.append(title, element('p', '',
    `You have spent ${formatDuration(seconds / 60)} here so far. Taller bars were longer visits.`));

  const midnight = new Date().setHours(0, 0, 0, 0);
  const longest = Math.max(60, ...log.map(([, spent]) => spent));
  const chart = element('div', 'chart');
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', `${countVisits(visits)} since midnight`);
  log.forEach(([startedAt, spent], index) => {
    const now = index === log.length - 1;
    const bar = element('i', now ? 'now' : '');
    bar.style.left = `${Math.max(0, Math.min(99, (startedAt - midnight) / DAY * 100))}%`;
    bar.style.height = now ? '100%' : `${Math.max(4, spent / longest * 85)}%`;
    chart.append(bar);
  });
  const axis = element('div', 'axis');
  ['Midnight', '6 am', 'Noon', '6 pm', 'Midnight'].forEach(text => axis.append(element('span', '', text)));
  const day = element('div');
  day.append(chart, axis);

  const close = element('button', 'main', 'Close the tab');
  close.addEventListener('click', () => send({ type: 'closeTab' }));
  const stay = element('button', '', 'Continue in gray');
  stay.addEventListener('click', async () => {
    await send({ type: 'continueVisit', pattern: followed });
    hidePause();
  });
  const buttons = element('div', 'buttons');
  buttons.append(close, stay);

  screen.append(element('div', 'site', followed), words, day, buttons);
  root.append(style, screen);
  // Keep the page's own keyboard shortcuts from working underneath.
  ['keydown', 'keyup', 'keypress'].forEach(type => pauseHost.addEventListener(type, event => event.stopPropagation()));

  document.documentElement.append(pauseHost);
  document.addEventListener('play', onPlay, true);
  stopMedia();
  apply();
  close.focus();
}

function hidePause() {
  if (!pauseHost) return;
  pauseHost.remove();
  pauseHost = null;
  document.removeEventListener('play', onPlay, true);
  apply();
  checkPage();
  tick();
}
