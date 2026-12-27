// Finds out whether a page is already dark.

function parseColour(value) {
  const parts = (value.match(/[\d.]+/g) || []).map(Number);
  if (parts.length < 3 || !value.startsWith('rgb')) return null;
  return { light: 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2], alpha: parts[3] ?? 1 };
}

// Looks at what is really behind the page in a few places. Pages that are
// already dark must not be flipped, or they would turn white.
function detectDarkPage() {
  if (!document.body || pauseHost) return pageIsDark;
  const lightBehind = element => {
    const colour = parseColour(getComputedStyle(element).backgroundColor);
    return colour && colour.alpha > 0.5 ? colour.light : null;
  };
  const points = [[0.5, 0.15], [0.5, 0.5], [0.5, 0.85], [0.1, 0.5], [0.9, 0.5]];
  let dark = 0;
  for (const [x, y] of points) {
    let element = document.elementFromPoint(innerWidth * x, innerHeight * y) || document.body;
    let light = null;
    while (element && light === null) {
      if (!element.matches(PICTURES)) light = lightBehind(element);
      element = element.parentElement;
    }
    // The body's background fills the window even where the body itself is short.
    if (light === null) light = lightBehind(document.body);
    if (light === null) {
      const scheme = getComputedStyle(document.documentElement).colorScheme;
      const prefersDark = matchMedia('(prefers-color-scheme: dark)').matches;
      light = /dark/.test(scheme) && (prefersDark || !/light/.test(scheme)) ? 0 : 255;
    }
    if (light < 90) dark += 1;
  }
  return dark >= 3;
}
