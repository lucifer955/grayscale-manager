// Builds the CSS that turns a page gray, dark, dim or blurred.

const STYLE_ID = 'grayscale-site-style';
const PICTURES = ':is(img, video, canvas, iframe, embed, object, svg image, [style*="background-image"])';
const CONTROLS = ':is(svg, button, input, select, progress, meter, [role="button"])';
const PARTS = `:is(${PICTURES}, ${CONTROLS}):not(html, body)`;
// The attribute matches nothing. It only raises the specificity to that of PICTURES.
const BLURRED = ':is(img, video, svg image, [data-grayscale-none])';
const READING = 'data-grayscale-reading';
const FLIP = 'invert(1)';
const PICTURE_BRIGHTNESS = 0.8;
const PAGE_BRIGHTNESS = 0.85;

// While the pause screen is up the page is hidden, so it needs no other effect.
const PAUSED_CSS = 'html { filter: none !important; overflow: hidden !important; } body { visibility: hidden !important; }';

const LAYER = `content: "" !important; display: block !important; visibility: visible !important; opacity: 1 !important;
  position: fixed !important; inset: 0 !important; width: auto !important; height: auto !important;
  min-width: 0 !important; min-height: 0 !important; max-width: none !important; max-height: none !important;
  margin: 0 !important; padding: 0 !important; border: 0 !important; z-index: 2147483647 !important;
  transform: none !important; filter: none !important; clip-path: none !important; mask: none !important;
  animation: none !important; transition: none !important; pointer-events: none !important;`;

// Open dialogs, popovers and fullscreen videos sit above any layer, so they get a filter.
function grayLayerCSS(level) {
  return `html::after {
  ${LAYER}
  background: rgb(128 128 128 / ${level}%) !important; mix-blend-mode: saturation !important;
}
:is(:modal, :popover-open, :fullscreen):not(html) { filter: grayscale(${level}%) !important; }
`;
}

function dimLayerCSS() {
  return `html::before {
  ${LAYER}
  background: rgb(0 0 0 / ${Math.round((1 - PAGE_BRIGHTNESS) * 100)}%) !important; mix-blend-mode: normal !important;
}
`;
}

function pageEffects(site, state, pageIsDark) {
  const inColour = isBreakFor(state, site);
  const layer = !inColour && state.wholePage;
  return {
    layer,
    flip: site.dark && !pageIsDark,
    gray: inColour || layer ? 0 : LEVELS[state.level] / 100,
    dimPictures: site.dark,
    dimPage: !site.dark && state.dimBright && !pageIsDark,
    blur: inColour ? 0 : state.blur
  };
}

const recolours = effects => effects.flip || effects.gray > 0;

function partFilters({ flip, gray, dimPictures }) {
  const dim = dimPictures ? [`brightness(${PICTURE_BRIGHTNESS})`] : [];
  const flips = flip ? [FLIP] : [];
  const grays = gray ? [`grayscale(${gray * 100}%)`] : [];
  return {
    picture: [...dim, ...grays],
    control: [...flips, ...grays],
    pictureInControl: [...dim, ...flips]
  };
}

function buildCSS(site, state, pageIsDark) {
  const effects = pageEffects(site, state, pageIsDark);
  const { picture, control, pictureInControl } = partFilters(effects);
  const rule = (selector, filters) => `${selector}:not([${READING}]) { filter: ${filters.join(' ') || 'none'} !important; }\n`;

  let css = '';
  if (effects.layer) css += grayLayerCSS(LEVELS[state.level]);
  if (effects.dimPage) css += dimLayerCSS();

  if (control.length) css += rule(CONTROLS, control) + rule(`${PARTS} ${CONTROLS}`, []);
  if (picture.length) {
    css += rule(PICTURES, picture);
    css += rule(`${CONTROLS} ${PICTURES}`, pictureInControl);
    css += rule(`${PICTURES} ${PICTURES}`, []);
  }
  if (effects.blur) {
    const blur = `blur(${effects.blur}px)`;
    css += rule(BLURRED, [...picture, blur]);
    if (control.length) css += rule(`${CONTROLS} ${BLURRED}`, [...pictureInControl, blur]);
    if (picture.length) css += rule(`${PICTURES} ${BLURRED}`, [blur]);
  }
  return css;
}
