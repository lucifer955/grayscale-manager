// Builds the CSS that turns a page gray, dark, dim or blurred.

const STYLE_ID = 'grayscale-site-style';
const PICTURES = ':is(img, video, canvas, iframe, embed, object, svg image, [style*="background-image"])';
// What gets a filter of its own: pictures, and controls the browser may draw itself.
const PARTS = ':is(img, video, canvas, iframe, embed, object, svg, button, input, select, progress, meter, [role="button"], [style*="background-image"]):not(html, body)';
// The attribute matches nothing. It makes these rules as strong as the ones for PICTURES.
const BLURRED = ':is(img, video, svg image, [data-grayscale-none])';
// Set on elements for a moment while recolour.js reads what the page itself wants.
const READING = 'data-grayscale-reading';
const FLIP = 'invert(1)';
const PICTURE_BRIGHTNESS = 0.8;
const PAGE_BRIGHTNESS = 0.85;

// While the pause screen is up the page is hidden, so it needs no other effect.
const PAUSED_CSS = 'html { filter: none !important; overflow: hidden !important; } body { visibility: hidden !important; }';

// Covers the window without catching clicks.
const LAYER = `content: "" !important; display: block !important; visibility: visible !important; opacity: 1 !important;
  position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important;
  min-width: 0 !important; min-height: 0 !important; max-width: none !important; max-height: none !important;
  margin: 0 !important; padding: 0 !important; border: 0 !important; z-index: 2147483647 !important;
  transform: none !important; filter: none !important; clip-path: none !important; mask: none !important;
  animation: none !important; transition: none !important; pointer-events: none !important;`;

// Removes the colour of everything under it, which the browser has to work out again
// on every frame. That makes scrolling slow, so it is only used for "Gray the whole page".
// Open dialogs, popovers and fullscreen videos sit above any layer, so they get a filter.
function grayLayerCSS(level) {
  return `html::after {
  ${LAYER}
  background: rgb(128 128 128 / ${level}%) !important; mix-blend-mode: saturation !important;
}
:is(:modal, :popover-open, :fullscreen):not(html) { filter: grayscale(${level}%) !important; }
`;
}

// Plain see-through black looks the same as a brightness filter and is cheap to draw.
// It leaves dialogs and fullscreen videos alone, because they sit above it.
function dimLayerCSS() {
  return `html::before {
  ${LAYER}
  background: rgb(0 0 0 / ${Math.round((1 - PAGE_BRIGHTNESS) * 100)}%) !important; mix-blend-mode: normal !important;
}
`;
}

// Gray the parts one by one, and leave the rest of the colours to recolour.js.
// A flipped page already has a filter on all of it, so its gray goes in there.
function graysParts(site, state, pageIsDark) {
  return !isBreakFor(state, site) && !(site.dark && !pageIsDark) && !state.wholePage;
}

function buildCSS(site, state, pageIsDark) {
  const inColour = isBreakFor(state, site);
  const flip = site.dark && !pageIsDark;
  const gray = `grayscale(${LEVELS[state.level]}%)`;
  const grayParts = graysParts(site, state, pageIsDark);
  const rule = (selector, filters) => `${selector}:not([${READING}]) { filter: ${filters.join(' ') || 'none'} !important; }\n`;

  let css = '';
  if (flip) css += `html { filter: ${inColour ? FLIP : `${FLIP} ${gray}`} !important; }\n`;
  else {
    if (!inColour && state.wholePage) css += grayLayerCSS(LEVELS[state.level]);
    if (state.dimBright && !pageIsDark) css += dimLayerCSS();
  }

  // Filters add up when elements are nested, so each effect is applied once, by the outermost one.
  const partGray = grayParts ? [gray] : [];
  if (grayParts) css += rule(PARTS, partGray) + rule(`${PARTS} ${PARTS}`, []);

  // Pictures are dimmed first and then flipped, so the page flip restores them exactly.
  const pictures = [];
  if (site.dark) pictures.push(`brightness(${PICTURE_BRIGHTNESS})`);
  if (flip) pictures.push(FLIP);
  if (pictures.length) {
    css += rule(PICTURES, [...pictures, ...partGray]);
    if (grayParts) css += rule(`${PARTS} ${PICTURES}`, pictures);
    css += rule(`${PICTURES} ${PICTURES}`, []);
  }

  if (state.blur > 0 && !inColour) {
    const blur = `blur(${state.blur}px)`;
    css += rule(BLURRED, [...pictures, ...partGray, blur]);
    if (grayParts) css += rule(`${PARTS} ${BLURRED}`, [...pictures, blur]);
    if (pictures.length) css += rule(`${PICTURES} ${BLURRED}`, [blur]);
  }
  return css;
}
