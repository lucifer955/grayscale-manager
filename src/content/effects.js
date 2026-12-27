// Builds the CSS that turns a page gray, dark, dim or blurred.

const STYLE_ID = 'grayscale-site-style';
const PICTURES = ':is(img, video, canvas, iframe, embed, object, svg image, [style*="background-image"])';
const FLIP = 'invert(1)';
const PICTURE_BRIGHTNESS = 0.8;
const PAGE_BRIGHTNESS = 0.85;

// While the pause screen is up the page is hidden, so it needs no other effect.
const PAUSED_CSS = 'html { filter: none !important; overflow: hidden !important; } body { visibility: hidden !important; }';

// A filter on the whole page makes the browser redraw all of it on every frame.
// A see-through layer that removes the colour looks the same and scrolls much faster.
// Open dialogs, popovers and fullscreen videos sit above any layer, so they get a filter.
function grayLayerCSS(level) {
  return `html::after {
  content: "" !important; display: block !important; visibility: visible !important; opacity: 1 !important;
  position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important;
  min-width: 0 !important; min-height: 0 !important; max-width: none !important; max-height: none !important;
  margin: 0 !important; padding: 0 !important; border: 0 !important; z-index: 2147483647 !important;
  transform: none !important; filter: none !important; clip-path: none !important; mask: none !important;
  animation: none !important; transition: none !important; pointer-events: none !important;
  background: rgb(128 128 128 / ${level}%) !important; mix-blend-mode: saturation !important;
}
:is(:modal, :popover-open, :fullscreen):not(html) { filter: grayscale(${level}%) !important; }
`;
}

function buildCSS(site, state, pageIsDark) {
  const inColour = isBreakFor(state, site);
  const flip = site.dark && !pageIsDark;
  const page = [];
  const pictures = [];

  // Pictures are dimmed first and then flipped, so the page flip restores them exactly.
  if (site.dark) pictures.push(`brightness(${PICTURE_BRIGHTNESS})`);
  if (flip) {
    pictures.push(FLIP);
    page.push(FLIP);
  }
  else if (state.dimBright && !pageIsDark) page.push(`brightness(${PAGE_BRIGHTNESS})`);
  if (!inColour) page.push(`grayscale(${LEVELS[state.level]}%)`);

  let css = '';
  if (page.length === 1 && !inColour) css += grayLayerCSS(LEVELS[state.level]);
  else if (page.length) css += `html { filter: ${page.join(' ')} !important; }\n`;
  if (pictures.length) {
    css += `${PICTURES} { filter: ${pictures.join(' ')} !important; }\n`;
    // A picture inside another one is already handled by its parent.
    css += `${PICTURES} ${PICTURES} { filter: none !important; }\n`;
  }
  if (state.blur > 0 && !inColour) {
    const blurred = [...pictures, `blur(${state.blur}px)`].join(' ');
    css += `:is(img, video, svg image) { filter: ${blurred} !important; }\n`;
    if (pictures.length) css += `${PICTURES} :is(img, video, svg image) { filter: blur(${state.blur}px) !important; }\n`;
  }
  return css;
}
