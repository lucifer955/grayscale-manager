// Turns this page gray and offers a colour break, like the extension does.
// The wait is as long as the real one. The break is 20 seconds, not 5 minutes.
const WAIT_SECONDS = 10;
const BREAK_SECONDS = 20;
const BAR_COLOURS = [
  '#e6372e', '#ff6a1f', '#ff9a00', '#ffc400', '#e9dc1c', '#9bd21f', '#3dbb3a', '#12b38a',
  '#14b8cf', '#1f8fe8', '#3a62ee', '#6b48e6', '#a23fdc', '#dd38b4', '#f0406f'
];

const $ = id => document.getElementById(id);
let mode = 'colour'; // colour, gray, wait or break
let endsAt = 0;
let timer = 0;

const secondsLeft = () => Math.max(0, (endsAt - Date.now()) / 1000);

function setMode(next, message) {
  clearInterval(timer);
  mode = next;
  if (mode === 'wait') endsAt = Date.now() + WAIT_SECONDS * 1000;
  if (mode === 'break') endsAt = Date.now() + BREAK_SECONDS * 1000;
  if (mode === 'wait' || mode === 'break') timer = setInterval(tick, 100);
  $('announce').textContent = message;
  draw();
}

function tick() {
  if (mode === 'break' && !secondsLeft()) return setMode('gray', 'The break is over. The page is gray again.');
  if (mode === 'wait' && !secondsLeft()) {
    clearInterval(timer);
    $('announce').textContent = 'You can start the break now.';
  }
  draw();
}

const turnGray = () => setMode('gray', 'The page is gray.');
const turnOff = () => setMode('colour', 'The page is in colour.');
const ask = () => setMode('wait', `Wait ${WAIT_SECONDS} seconds.`);
const startBreak = () => setMode('break', `Colour is on for ${BREAK_SECONDS} seconds.`);

function view() {
  const seconds = Math.ceil(secondsLeft());
  if (mode === 'colour') return { title: 'This page is in full colour', button: 'Make it gray', run: turnGray };
  if (mode === 'gray') return { title: 'This page is gray', button: `Take a ${BREAK_SECONDS} second colour break`, run: ask };
  if (mode === 'break') return { title: 'Colour is on for', clock: `0:${String(seconds).padStart(2, '0')}`, button: 'Go gray now', run: turnGray };
  if (seconds) return { title: 'Do you need colour?', short: `Colour in ${seconds} s`, clock: seconds, note: 'seconds to think it over', button: 'Stay gray', run: turnGray };
  return { title: 'Still want colour?', note: 'You can start now, or stay gray.', button: 'Start the break', run: startBreak };
}

function draw() {
  const now = view();
  const root = document.documentElement;
  root.classList.toggle('gray', mode === 'gray' || mode === 'wait');
  root.dataset.mode = mode;

  $('toggle').textContent = mode === 'colour' ? 'Make this page gray' : 'Turn the demo off';

  $('cardTitle').textContent = now.title;
  $('cardClock').textContent = now.clock ?? '';
  $('cardNote').textContent = now.note ?? (mode === 'break' ? 'It turns gray by itself when the time runs out.' : '');
  $('cardButton').textContent = now.button;
  $('cardStay').hidden = now.run !== startBreak;

  $('dockText').textContent = now.short ?? (now.clock ? `${now.title} ${now.clock}` : now.title);
  $('dockButton').textContent = now.button;

  const spent = mode === 'break' ? (1 - secondsLeft() / BREAK_SECONDS) * BAR_COLOURS.length : 0;
  BAR_COLOURS.forEach((colour, index) => {
    const drained = Math.max(0, Math.min(1, spent - index)) * 100;
    $('bars').children[index].style.background = `linear-gradient(to bottom, #484848 ${drained}%, ${colour} ${drained}%)`;
  });
}

BAR_COLOURS.forEach(() => $('bars').append(document.createElement('i')));
$('toggle').addEventListener('click', () => (mode === 'colour' ? turnGray() : turnOff()));
$('cardButton').addEventListener('click', () => view().run());
$('dockButton').addEventListener('click', () => view().run());
$('cardStay').addEventListener('click', turnGray);

// The bar at the bottom steps aside while the hero button or the card is on screen.
const onScreen = new Set();
const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) onScreen[isIntersecting ? 'add' : 'delete'](target);
  $('dock').classList.toggle('away', onScreen.size > 0);
});
watcher.observe($('toggle'));
watcher.observe($('card'));

draw();
document.documentElement.classList.add('ready');
