// Changes the page's own colours once per element, for gray and for Dark page.

const MARK = 'data-grayscale';
const RULES_ID = 'grayscale-site-colours';
const FRAME_BUDGET = 5; // ms
const FIRST_BUDGET = 40; // ms
const BATCH = 120;
const RESCAN_GAP = 1000;
const KEEP_MOVING = 'transform, translate, scale, rotate, opacity, visibility, width, height, min-width, min-height, max-width, '
  + 'max-height, top, right, bottom, left, margin, padding, flex-basis, flex-grow, grid-template-rows, grid-template-columns, clip-path';
const READING_CSS = `[${READING}], [${READING}]::before, [${READING}]::after { transition-property: ${KEEP_MOVING} !important; }`;
const SIDES = ['top', 'right', 'bottom', 'left'];

function readColour(text) {
  const [, name, inside] = text.match(/^([a-z]+)\((.*)\)$/) || [];
  if (!name) return null;
  const [main, slash] = inside.split('/');
  const parts = main.trim().split(/[\s,]+/);
  const space = name === 'color' ? parts.shift() : name;
  const [x, y, z, a] = parts.map(part => (part === 'none' ? 0 : parseFloat(part)));
  const alpha = slash ? parseFloat(slash) || 0 : a ?? 1;
  if (space.startsWith('xyz')) return null;
  if (name === 'rgb' || name === 'rgba') return { rgb: [x / 255, y / 255, z / 255], alpha };
  if (name === 'color') return { rgb: [x, y, z], alpha };

  const polar = name === 'oklch' || name === 'lch';
  const angle = z * Math.PI / 180;
  const [p, q] = polar ? [y * Math.cos(angle), y * Math.sin(angle)] : [y, z];
  let linear;
  if (name === 'oklab' || name === 'oklch') {
    const l = (x + 0.3963377774 * p + 0.2158037573 * q) ** 3;
    const m = (x - 0.1055613458 * p - 0.0638541728 * q) ** 3;
    const s = (x - 0.0894841775 * p - 1.291485548 * q) ** 3;
    linear = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  } else if (name === 'lab' || name === 'lch') {
    const fy = (x + 16) / 116;
    const cube = f => (f > 6 / 29 ? f ** 3 : (f - 4 / 29) * 108 / 841);
    const [X, Y, Z] = [0.96422 * cube(fy + p / 500), cube(fy), 0.82521 * cube(fy - q / 200)];
    linear = [
      3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z,
      -0.9787684 * X + 1.9161415 * Y + 0.033454 * Z,
      0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z
    ];
  } else return null;
  const rgb = linear.map(value => {
    const v = Math.min(1, Math.max(0, value));
    return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  });
  return { rgb, alpha };
}

const lightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// Children inherit changed colours. This keeps them from being changed twice.
const originals = new Map();
const changed = [new Map(), new Map()];

const originalColour = text => originals.get(text) ?? text;

function changeColour(text, gray, flip) {
  const own = originalColour(text);
  const known = changed[Number(flip)];
  if (known.has(own)) return known.get(own);
  let result = own;
  const colour = readColour(own);
  const hasColour = colour && Math.max(...colour.rgb) - Math.min(...colour.rgb) > 0.015;
  if (colour && colour.alpha > 0 && (flip || (gray && hasColour))) {
    const rgb = flip ? colour.rgb.map(value => 1 - value) : colour.rgb;
    const light = lightness(rgb);
    const values = rgb.map(value => +Math.min(1, Math.max(0, value + (light - value) * gray)).toFixed(4));
    result = `color(srgb ${values.join(' ')}${colour.alpha < 1 ? ` / ${+colour.alpha.toFixed(4)}` : ''})`;
    if (!originals.has(result)) originals.set(result, own);
  }
  known.set(own, result);
  return result;
}

function changeColours(text, gray, flip) {
  return text.replace(/\b(?:rgba?|oklch|oklab|lch|lab|color)\([^()]*\)/g, colour => changeColour(colour, gray, flip));
}

function forgetColours() {
  originals.clear();
  changed.forEach(known => known.clear());
}

const isClear = colour => { const read = readColour(colour); return Boolean(read) && read.alpha === 0; };
const parentOf = element => element.parentElement || (element.parentNode && element.parentNode.host) || null;

const photoAreas = new WeakSet();

function photoDeclarations(style, gray, dim) {
  const layers = [];
  if (dim) layers.push([`rgb(0 0 0 / ${+(1 - PICTURE_BRIGHTNESS).toFixed(2)})`, 'normal']);
  if (gray) layers.push([`rgb(128 128 128 / ${gray})`, 'saturation']);
  if (!layers.length) return '';
  const before = { image: layers.map(([colour]) => `linear-gradient(${colour}, ${colour})`), 'blend-mode': layers.map(([, mode]) => mode) };
  const same = { size: 'auto', position: '0% 0%', repeat: 'repeat', origin: 'border-box', clip: 'border-box', attachment: 'scroll' };
  for (const [name, value] of Object.entries(same)) before[name] = layers.map(() => value);
  return Object.entries(before)
    .map(([name, values]) => `background-${name}: ${[...values, style.getPropertyValue(`background-${name}`)].join(', ')} !important;`)
    .join('');
}

function newDeclarations(style, { gray, flip, dim, filters, isLeaf, isPage }) {
  const picture = style.backgroundImage;
  const hasPicture = picture.includes('url(');
  // A filter on an element with children would move its fixed children.
  if (isLeaf && hasPicture) {
    const own = style.filter === 'none' ? [] : [style.filter];
    return filters.control.length ? `filter: ${[...own, ...filters.control].join(' ')} !important;` : '';
  }
  let css = '';
  const add = (name, value) => {
    const next = changeColours(value, gray, flip);
    if (next !== value) css += `${name}: ${next} !important;`;
  };
  add('color', style.color);
  if (style.webkitTextFillColor && style.webkitTextFillColor !== style.color) add('-webkit-text-fill-color', style.webkitTextFillColor);
  add('background-color', style.backgroundColor);
  if (flip && hasPicture && (isPage || !/^no-repeat\b/.test(style.backgroundRepeat))) css += 'background-image: none !important;';
  else if (hasPicture && style.backgroundSize === 'cover') css += photoDeclarations(style, gray, dim);
  else if (picture !== 'none') add('background-image', picture);
  if (style.boxShadow !== 'none') add('box-shadow', style.boxShadow);
  if (style.textShadow !== 'none') add('text-shadow', style.textShadow);
  if (style.textDecorationLine !== 'none') add('text-decoration-color', style.textDecorationColor);
  for (const side of SIDES) {
    if (style.getPropertyValue(`border-${side}-width`) !== '0px') add(`border-${side}-color`, style.getPropertyValue(`border-${side}-color`));
  }
  return css;
}

function windowDeclaration(style) {
  const bare = one => isClear(one.backgroundColor) && one.backgroundImage === 'none';
  if (!bare(style) || (document.body && !bare(getComputedStyle(document.body)))) return '';
  return `background-color: ${changeColour('rgb(255, 255, 255)', 0, true)} !important;`;
}

let recolouring = null;
const marks = new Map();
const markRules = [];
const colourRoots = new Map();
let toLookAt = new Map();
let lookList = [];
let lookIndex = 0;
let lookFrame = 0;
let nextBudget = FRAME_BUDGET;
let lastRescan = 0;
let rescanTimer = null;
const withoutShadow = new Set();
let shadowTimer = null;
let shadowTries = 0;

function markFor(declarations) {
  const key = declarations.join('|');
  let mark = marks.get(key);
  if (mark === undefined) {
    mark = String(marks.size + 1);
    marks.set(key, mark);
    // The :not() makes the rule stronger than the page's own !important rules.
    const selector = `[${MARK}="${mark}"]:not(#g#g#g)`;
    ['', '::before', '::after'].forEach((pseudo, index) => {
      if (!declarations[index]) return;
      const rule = `${selector}${pseudo} { ${declarations[index]} }`;
      markRules.push(rule);
      colourRoots.forEach(style => { if (style.sheet) style.sheet.insertRule(rule, style.sheet.cssRules.length); });
    });
  }
  return mark;
}

function addColourRules(root) {
  const style = document.createElement('style');
  style.id = RULES_ID;
  style.textContent = [root === document ? '' : recolouring.css, READING_CSS, ...markRules].join('\n');
  (root === document ? document.head || document.documentElement : root).append(style);
  colourRoots.set(root, style);
}

function openShadow(element) {
  const root = element.openOrClosedShadowRoot || element.shadowRoot;
  if (!root) {
    withoutShadow.add(element);
    return;
  }
  withoutShadow.delete(element);
  if (colourRoots.has(root)) return;
  addColourRules(root);
  watchColours(root);
  for (const child of root.children) lookAt(child, 'all');
}

function checkShadows() {
  shadowTimer = null;
  shadowTries += 1;
  for (const element of withoutShadow) {
    if (element.isConnected) openShadow(element);
    else withoutShadow.delete(element);
  }
  if (withoutShadow.size && shadowTries < 8) shadowTimer = setTimeout(checkShadows, 250 * shadowTries);
}

function lookAt(element, how) {
  if (toLookAt.get(element) !== 'all') toLookAt.set(element, how);
  if (!lookFrame) lookFrame = requestAnimationFrame(lookNow);
}

function rescanSoon() {
  if (rescanTimer) return;
  rescanTimer = setTimeout(() => {
    rescanTimer = null;
    lastRescan = Date.now();
    rescan();
  }, Math.max(0, lastRescan + RESCAN_GAP - Date.now()));
}

function rescan() {
  if (!recolouring) return;
  lookAt(document.documentElement, 'all');
  colourRoots.forEach((_, root) => {
    if (root === document) return;
    if (root.host.isConnected) for (const child of root.children) lookAt(child, 'all');
    else colourRoots.delete(root);
  });
}

function insideQueued(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (toLookAt.get(parent) === 'all') return true;
  }
  return false;
}

function partAround(element) {
  const slot = element.openOrClosedAssignedSlot || element.assignedSlot;
  return (element.parentElement && element.parentElement.closest(PARTS)) || (slot && slot.closest(PARTS));
}

function fillLookList() {
  lookList = [];
  lookIndex = 0;
  for (const [element, how] of toLookAt) {
    if (!element.isConnected || insideQueued(element)) continue;
    if (partAround(element)) continue;
    const skipped = new Set();
    for (const one of how === 'all' ? [element, ...element.querySelectorAll('*')] : [element]) {
      const slot = one.openOrClosedAssignedSlot || one.assignedSlot;
      if (skipped.has(one.parentElement) || (slot && slot.closest(PARTS))) skipped.add(one);
      else {
        if (one.matches(PARTS)) skipped.add(one);
        lookList.push(one);
      }
    }
  }
  toLookAt = new Map();
}

function recolourBatch(batch) {
  const { gray, flip, dim, blur, filters } = recolouring;
  const elements = batch.filter(element => element.isConnected && !/^(head|style|script|link|meta|title|br|template|noscript)$/.test(element.localName));
  if (!elements.length) return;
  const settleStyles = () => getComputedStyle(elements[0]).color;

  if (flip && elements.includes(document.body) && !elements.includes(document.documentElement)) elements.unshift(document.documentElement);

  // Page animations have to start before the marks are touched, or they are lost.
  settleStyles();
  elements.forEach(element => {
    element.setAttribute(READING, '');
    element.removeAttribute(MARK);
  });
  const found = elements.map(element => {
    const style = getComputedStyle(element);
    if (element.matches(PARTS)) {
      let css = '';
      // Needed even if it looks unchanged: the parent may change in this same batch.
      if ((flip || gray < 1) && !element.matches('img, video, canvas, iframe')) css += `color: ${originalColour(style.color)} !important;`;
      if (style.filter !== 'none') {
        const ours = element.matches(PICTURES) ? filters.picture : filters.control;
        const blurs = blur && element.matches('img, video') ? [`blur(${blur}px)`] : [];
        css += `filter: ${[style.filter, ...ours, ...blurs].join(' ')} !important;`;
      }
      return css ? [css, '', ''] : null;
    }

    const isPage = element === document.documentElement || element === document.body;
    const onPhoto = photoAreas.has(parentOf(element))
      || (!isPage && style.backgroundSize === 'cover' && style.backgroundImage.includes('url('));
    if (onPhoto) photoAreas.add(element);
    else photoAreas.delete(element);
    const how = { gray, dim, flip: flip && !onPhoto, filters: onPhoto ? filters.onPhoto : filters, isPage };

    const isLeaf = !element.childElementCount && !element.firstChild && !isPage;
    const declarations = [newDeclarations(style, { ...how, isLeaf })];
    if (flip && onPhoto && !declarations[0].startsWith('color:')) {
      declarations[0] = `color: ${changeColour(style.color, gray, false)} !important;${declarations[0]}`;
    }
    if (flip && element === document.documentElement) declarations[0] += windowDeclaration(style);
    for (const pseudo of ['::before', '::after']) {
      const pseudoStyle = getComputedStyle(element, pseudo);
      declarations.push(/^(none|normal)$/.test(pseudoStyle.content) ? '' : newDeclarations(pseudoStyle, { ...how, isLeaf: true }));
    }
    if (/(^|;)filter:/.test(declarations[0])) return [declarations[0], '', ''];
    return declarations.some(Boolean) ? declarations : null;
  });
  found.forEach((declarations, index) => {
    if (declarations) elements[index].setAttribute(MARK, markFor(declarations));
  });
  settleStyles();
  elements.forEach(element => {
    element.removeAttribute(READING);
    if (element.localName.includes('-') || element.openOrClosedShadowRoot || element.shadowRoot) openShadow(element);
  });
}

function lookNow() {
  lookFrame = 0;
  if (!recolouring) return;
  const end = performance.now() + nextBudget;
  nextBudget = FRAME_BUDGET;
  do {
    if (lookIndex >= lookList.length) {
      if (!toLookAt.size) break;
      fillLookList();
    }
    recolourBatch(lookList.slice(lookIndex, lookIndex + BATCH));
    lookIndex += BATCH;
  } while (performance.now() < end);

  if (lookIndex < lookList.length || toLookAt.size) lookFrame = lookFrame || requestAnimationFrame(lookNow);
  else {
    lookList = [];
    if (withoutShadow.size && !shadowTimer && shadowTries < 8) shadowTimer = setTimeout(checkShadows, 100);
  }
}

const colourObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(changes => {
  for (const { type, target, addedNodes, attributeName, oldValue } of changes) {
    if (type === 'childList') {
      for (const node of addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || node.id === RULES_ID || node.id === STYLE_ID) continue;
        if (node.localName === 'style' || node.localName === 'link') rescanSoon();
        else {
          shadowTries = 0;
          lookAt(node, 'all');
        }
      }
    } else if (target === document.documentElement || target === document.body) rescanSoon();
    else if (attributeName !== 'style' || /color|background|border|shadow|--/.test(`${oldValue} ${target.getAttribute('style')}`)) lookAt(target, 'all');
  }
});

function watchColours(root) {
  colourObserver.observe(root, {
    childList: true, subtree: true, attributes: true, attributeOldValue: true,
    attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'dark']
  });
}

function onStylesLoaded(event) {
  if (event.target.localName === 'link') rescanSoon();
}

function onHover(event) {
  const element = event.target;
  if (element.nodeType !== Node.ELEMENT_NODE) return;
  lookAt(element, 'one');
  const link = element.closest('a');
  if (link) lookAt(link, 'one');
}

function startRecolouring(effects, css) {
  const { gray, flip, blur } = effects;
  if (recolouring && recolouring.gray === gray && recolouring.flip === flip && recolouring.css === css) return;
  stopRecolouring();
  const filters = { ...partFilters(effects), onPhoto: partFilters({ ...effects, flip: false }) };
  recolouring = { gray, flip, dim: effects.dimPictures, blur, filters, css };
  shadowTries = 0;
  addColourRules(document);
  watchColours(document);
  document.addEventListener('load', onStylesLoaded, true);
  document.addEventListener('pointerover', onHover, { capture: true, passive: true });
  document.addEventListener('pointerout', onHover, { capture: true, passive: true });
  window.addEventListener('load', rescanSoon);
  nextBudget = FIRST_BUDGET;
  rescan();
}

function stopRecolouring() {
  if (!recolouring) return;
  recolouring = null;
  colourObserver.disconnect();
  cancelAnimationFrame(lookFrame);
  clearTimeout(rescanTimer);
  clearTimeout(shadowTimer);
  lookFrame = 0;
  rescanTimer = null;
  shadowTimer = null;
  lookList = [];
  lookIndex = 0;
  toLookAt = new Map();
  withoutShadow.clear();
  forgetColours();
  marks.clear();
  markRules.length = 0;
  colourRoots.forEach(style => style.remove());
  colourRoots.clear();
  document.removeEventListener('load', onStylesLoaded, true);
  document.removeEventListener('pointerover', onHover, true);
  document.removeEventListener('pointerout', onHover, true);
  window.removeEventListener('load', rescanSoon);
}
