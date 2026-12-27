// Opens once after install: pick sites, then see what happens next.

const $ = id => document.getElementById(id);
const tiles = [...document.querySelectorAll('.tile')];
const isPicked = tile => tile.getAttribute('aria-pressed') === 'true';
let others = []; // addresses typed by hand

const siteCount = count => `${count} ${count === 1 ? 'site' : 'sites'}`;

function chosenSites() {
  return tiles.filter(isPicked)
    .map(tile => ({ name: tile.dataset.name, pattern: tile.dataset.pattern }))
    .concat(others.map(pattern => ({ name: pattern, pattern })));
}

function render() {
  const count = chosenSites().length;
  $('finish').disabled = !count;
  $('finish').textContent = count ? `Make ${siteCount(count)} gray` : 'Pick a site first';
  $('added').replaceChildren(...others.map(pattern => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Remove ${pattern}`);
    const name = document.createElement('span');
    name.textContent = pattern;
    const remove = document.createElement('b');
    remove.textContent = 'Remove';
    button.append(name, remove);
    button.addEventListener('click', () => {
      others = others.filter(other => other !== pattern);
      render();
      $('other').focus();
    });
    return button;
  }));
}

// Moves what was typed onto the list. Returns false if it is not an address.
function addTyped() {
  const typed = $('other').value.trim();
  $('error').textContent = '';
  if (!typed) return true;
  const pattern = normalizePattern(typed);
  if (!pattern || pattern.startsWith('/')) {
    $('error').textContent = 'Enter a site address, like example.com.';
    $('other').focus();
    return false;
  }
  const tile = tiles.find(item => item.dataset.pattern === pattern);
  if (tile) tile.setAttribute('aria-pressed', 'true');
  else if (!others.includes(pattern)) others.push(pattern);
  $('other').value = '';
  render();
  return true;
}

function showDone(sites) {
  document.documentElement.classList.add('finished');
  $('doneTitle').textContent = `${siteCount(sites.length)} ${sites.length === 1 ? 'is' : 'are'} gray now`;
  $('doneSites').textContent = sites.map(site => site.name).join(', ');
  const first = sites.find(site => !site.pattern.startsWith('/'));
  $('open').hidden = !first;
  if (first) {
    $('open').textContent = `Open ${first.name}`;
    $('open').href = `https://${first.pattern}`;
  }
  $('pick').hidden = true;
  $('done').hidden = false;
}

async function finish() {
  if (!addTyped()) return;
  $('finish').disabled = true;
  for (const site of chosenSites()) {
    // The background script refuses sites that are already listed, which is fine here.
    await browser.runtime.sendMessage({ type: 'addSite', ...site });
  }
  const { patterns } = await loadState();
  if (!patterns.length) {
    render();
    $('error').textContent = 'Your sites could not be saved. Try again.';
    return;
  }
  showDone(patterns);
  window.scrollTo(0, 0);
  $('doneTitle').focus();
}

tiles.forEach(tile => tile.addEventListener('click', () => {
  tile.setAttribute('aria-pressed', String(!isPicked(tile)));
  render();
}));
$('otherForm').addEventListener('submit', event => {
  event.preventDefault();
  addTyped();
});
$('finish').addEventListener('click', finish);
$('change').addEventListener('click', () => browser.runtime.openOptionsPage());

Promise.all([loadState(), browser.runtime.getPlatformInfo()]).then(([{ patterns }, { os }]) => {
  const platform = os === 'android' ? 'android' : 'desktop';
  document.querySelectorAll('[data-only]').forEach(element => { element.hidden = element.dataset.only !== platform; });
  if (patterns.length) {
    showDone(patterns);
    return;
  }
  render();
  $('pick').hidden = false;
});
