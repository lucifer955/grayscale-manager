// Keeps the page in line with the saved state.

let state = null;
let pageIsDark = false;
let breakTimer = null;

function apply() {
  if (!state) return;
  const site = findSite(state.patterns, window.location.href);
  followSite(site ? site.pattern : null);
  const effects = site && !pauseHost ? pageEffects(site, state, pageIsDark) : null;
  const css = pauseHost ? PAUSED_CSS : site ? buildCSS(site, state, pageIsDark) : '';
  let style = document.getElementById(STYLE_ID);

  if (!css) {
    if (style) style.remove();
  } else {
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      (document.head || document.documentElement).append(style);
    }
    if (style.textContent !== css) style.textContent = css;
  }

  if (effects && recolours(effects)) startRecolouring(effects, css);
  else stopRecolouring();

  // Go gray on time even if the background script is slow to wake up.
  clearTimeout(breakTimer);
  if (isBreakFor(state, site)) breakTimer = setTimeout(apply, state.colourBreak.until - Date.now() + 50);
}

// Reading the page's colours forces a layout, which is slow while a page is
// loading, so only do it when a setting depends on the answer.
function updatePageIsDark() {
  const site = state && findSite(state.patterns, window.location.href);
  if (!site || !(site.dark || state.dimBright)) return false;
  const dark = detectDarkPage();
  if (dark === pageIsDark) return false;
  pageIsDark = dark;
  return true;
}

function checkPage() {
  if (updatePageIsDark()) apply();
}

// Busy pages change their attributes many times a second. One check covers them all.
let checkTimer = null;

function checkPageSoon() {
  if (checkTimer) return;
  checkTimer = setTimeout(() => {
    checkTimer = null;
    checkPage();
  }, 250);
}

async function refresh() {
  state = await loadState();
  updatePageIsDark();
  apply();
}

refresh();

browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some(key => key !== 'stats')) refresh();
});

browser.runtime.onMessage.addListener(message => {
  if (message && message.type === 'addressChanged') {
    updatePageIsDark();
    apply();
    setTimeout(checkPage, 500);
  }
});

function watchPage() {
  checkPage();
  arrive();
  setTimeout(checkPage, 1500);
  // Many sites switch their own theme by changing these attributes.
  const observer = new MutationObserver(checkPageSoon);
  const options = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'dark'] };
  observer.observe(document.documentElement, options);
  if (document.body) observer.observe(document.body, options);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchPage, { once: true });
else watchPage();
window.addEventListener('load', checkPage, { once: true });
window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
