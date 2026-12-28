// Turns the page's own colours gray, once for each element, so nothing has to be
// worked out again while scrolling. Pictures and controls get a filter from effects.js.
//
// Every element with colour gets a mark, and one rule per mark holds the gray versions.
// Taking the rules away brings all the colours back.

const MARK = 'data-grayscale';
const RULES_ID = 'grayscale-site-colours';
const FRAME_BUDGET = 5;      // ms of work in one frame
const FIRST_BUDGET = 40;     // ms for the first look, to keep colour from flashing
const BATCH = 120;
const RESCAN_GAP = 1000;
// Lets movement on the page carry on while colours jump to their final value.
const KEEP_MOVING = 'transform, translate, scale, rotate, opacity, visibility, width, height, min-width, min-height, max-width, '
  + 'max-height, top, right, bottom, left, margin, padding, flex-basis, flex-grow, grid-template-rows, grid-template-columns, clip-path';
const READING_CSS = `[${READING}], [${READING}]::before, [${READING}]::after { transition-property: ${KEEP_MOVING} !important; }`;
const SIDES = ['top', 'right', 'bottom', 'left'];

// strength is 0 to 1. Gives the text back unchanged if there is no colour in it.
function grayColour(text, strength) {
  const [, name, inside] = text.match(/^([a-z]+)\((.*)\)$/) || [];
  if (!name) return text;
  const [main, slash] = inside.split('/');
  const parts = main.trim().split(/[\s,]+/);
  const number = part => (part === 'none' ? 0 : parseFloat(part));
  const keep = 1 - strength;
  const round = value => +value.toFixed(4);

  if (name === 'rgb' || name === 'rgba') {
    const [r, g, b, a] = parts.map(number);
    const alpha = slash ? slash.trim() : a ?? 1;
    if (Number(alpha) === 0 || Math.max(r, g, b) - Math.min(r, g, b) < 4) return text;
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return `rgb(${[r, g, b].map(value => Math.round(light + (value - light) * keep)).join(' ')} / ${alpha})`;
  }

  const end = slash ? ` / ${slash.trim()})` : ')';
  if (name === 'oklch' || name === 'lch') {
    if (number(parts[1]) < (name === 'lch' ? 1 : 0.004)) return text;
    return `${name}(${parts[0]} ${round(number(parts[1]) * keep)} ${parts[2]}${end}`;
  }
  if (name === 'oklab' || name === 'lab') {
    if (Math.hypot(number(parts[1]), number(parts[2])) < (name === 'lab' ? 1 : 0.004)) return text;
    return `${name}(${parts[0]} ${round(number(parts[1]) * keep)} ${round(number(parts[2]) * keep)}${end}`;
  }
  if (name === 'color' && !parts[0].startsWith('xyz')) {
    const [r, g, b] = parts.slice(1).map(number);
    if (Math.max(r, g, b) - Math.min(r, g, b) < 0.015) return text;
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return `color(${parts[0]} ${[r, g, b].map(value => round(light + (value - light) * keep)).join(' ')}${end}`;
  }
  return text;
}

// The same for values with colours inside them, like shadows and gradients.
function grayColours(text, strength) {
  return text.replace(/\b(?:rgba?|oklch|oklab|lch|lab|color)\([^()]*\)/g, colour => grayColour(colour, strength));
}

// The declarations that take the colour out of one element or pseudo-element.
function grayDeclarations(style, strength, isLeaf) {
  const picture = style.backgroundImage;
  // A picture set in CSS needs a filter. That is only safe without children, because a
  // filter changes where fixed children are placed.
  if (isLeaf && picture.includes('url(')) {
    return `filter: ${style.filter === 'none' ? '' : `${style.filter} `}grayscale(${strength}) !important;`;
  }
  let css = '';
  const add = (name, value) => {
    const gray = grayColours(value, strength);
    if (gray !== value) css += `${name}: ${gray} !important;`;
  };
  add('color', style.color);
  add('background-color', style.backgroundColor);
  if (picture !== 'none') add('background-image', picture);
  if (style.boxShadow !== 'none') add('box-shadow', style.boxShadow);
  if (style.textShadow !== 'none') add('text-shadow', style.textShadow);
  if (style.textDecorationLine !== 'none') add('text-decoration-color', style.textDecorationColor);
  for (const side of SIDES) {
    if (style.getPropertyValue(`border-${side}-width`) !== '0px') add(`border-${side}-color`, style.getPropertyValue(`border-${side}-color`));
  }
  return css;
}

let recolouring = null;      // { strength, css, blur } while it is on
const marks = new Map();     // declarations -> mark
const markRules = [];
const colourRoots = new Map(); // the document and its shadow roots -> their style element
let toLookAt = new Map();    // element -> what to look at: 'one' or 'all' inside it too
let lookList = [];
let lookIndex = 0;
let lookFrame = 0;
let nextBudget = FRAME_BUDGET;
let lastRescan = 0;
let rescanTimer = null;
const withoutShadow = new Set(); // custom elements that may get a shadow root later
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
  // Page styles do not reach into shadow roots, so those need the filters too.
  style.textContent = [root === document ? '' : recolouring.css, READING_CSS, ...markRules].join('\n');
  (root === document ? document.head || document.documentElement : root).append(style);
  colourRoots.set(root, style);
}

function openShadow(element) {
  // Firefox lets extensions see closed shadow roots as well.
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

// Page-wide changes can come in bursts, so they are looked at once a second at most.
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

// Lists the elements to look at. Anything inside a filtered part is gray already.
function fillLookList() {
  lookList = [];
  lookIndex = 0;
  for (const [element, how] of toLookAt) {
    if (!element.isConnected || insideQueued(element)) continue;
    if (element.parentElement && element.parentElement.closest(PARTS)) continue;
    const skipped = new Set();
    for (const one of how === 'all' ? [element, ...element.querySelectorAll('*')] : [element]) {
      if (skipped.has(one.parentElement)) skipped.add(one);
      else {
        if (one.matches(PARTS)) skipped.add(one);
        lookList.push(one);
      }
    }
  }
  toLookAt = new Map();
}

function recolourBatch(batch) {
  const { strength, blur } = recolouring;
  const elements = batch.filter(element => element.isConnected && !/^(head|style|script|link|meta|title|br|template|noscript)$/.test(element.localName));
  if (!elements.length) return;
  const settleStyles = () => getComputedStyle(elements[0]).color;

  // Let the page start its own animations first, then read the final colours without our gray.
  settleStyles();
  elements.forEach(element => {
    element.setAttribute(READING, '');
    element.removeAttribute(MARK);
  });
  const found = elements.map(element => {
    const style = getComputedStyle(element);
    if (element.matches(PARTS)) {
      // Keep a filter the page set itself, like the blur over a spoiler.
      if (style.filter === 'none') return null;
      return [`filter: ${style.filter} grayscale(${strength})${blur ? ` blur(${blur}px)` : ''} !important;`, '', ''];
    }
    const declarations = [grayDeclarations(style, strength, !element.childElementCount && !element.firstChild)];
    for (const pseudo of ['::before', '::after']) {
      const pseudoStyle = getComputedStyle(element, pseudo);
      declarations.push(/^(none|normal)$/.test(pseudoStyle.content) ? '' : grayDeclarations(pseudoStyle, strength, true));
    }
    // The element's own filter covers its pseudo-elements.
    if (declarations[0].startsWith('filter')) return [declarations[0], '', ''];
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
        // New page styles can change the colour of anything.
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

// Links and rows often change colour under the pointer.
function onHover(event) {
  const element = event.target;
  if (element.nodeType !== Node.ELEMENT_NODE) return;
  lookAt(element, 'one');
  const link = element.closest('a');
  if (link) lookAt(link, 'one');
}

function startRecolouring(strength, css, blur) {
  if (recolouring && recolouring.strength === strength && recolouring.css === css) return;
  stopRecolouring();
  recolouring = { strength, css, blur };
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
  marks.clear();
  markRules.length = 0;
  colourRoots.forEach(style => style.remove());
  colourRoots.clear();
  document.removeEventListener('load', onStylesLoaded, true);
  document.removeEventListener('pointerover', onHover, true);
  document.removeEventListener('pointerout', onHover, true);
  window.removeEventListener('load', rescanSoon);
}
