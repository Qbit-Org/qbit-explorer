export const formatterXAxis = (
  locale: string,
  windowPreference: string,
  value: string | number
) => {
  if (typeof value === 'string' && value.length === 0) {
    return null;
  }

  const date = new Date(value);
  switch (windowPreference) {
    case '2h':
      return date.toLocaleTimeString(locale, { hour: 'numeric', minute: 'numeric' });
    case '24h':
    case '3d':
    case '1w':
    case '1m':
    case '3m':
    case '6m':
    case '1y':
      return date.toLocaleTimeString(locale, { month: 'long', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    case '2y':
    case '3y':
    case '4y':
    case 'all':
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });
  }
};

export const formatterXAxisLabel = (
  locale: string,
  windowPreference: string,
) => {
  const date = new Date();
  switch (windowPreference) {
    case '2h':
    case '24h':
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
    case '3d':
    case '1w':
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'long' });
    case '1m':
    case '3m':
    case '6m':
      return date.toLocaleDateString(locale, { year: 'numeric' });
    case '1y':
    case '2y':
    case '3y':
    case '4y':
      return null;
  }
};

export const formatterXAxisTimeCategory = (
  locale: string,
  windowPreference: string,
  value: number
) => {
  const date = new Date(value);
  switch (windowPreference) {
    case '2h':
      return date.toLocaleTimeString(locale, { hour: 'numeric', minute: 'numeric' });
    case '24h':
      return date.toLocaleTimeString(locale, { weekday: 'short', hour: 'numeric' });
    case '3d':
    case '1w':
      return date.toLocaleTimeString(locale, { month: 'short', day: 'numeric', hour: 'numeric' });
    case '1m':
    case '3m':
      return date.toLocaleDateString(locale, { month: 'long', day: 'numeric' });
    case '6m':
    case '1y':
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
    case '2y':
    case '3y':
    case '4y':
    case 'all':
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'long' });
  }
};

/**
 * The plain rgb() or rgba() form of a color-mix() expression, as the browser
 * computes it, or the expression itself where it has no such form.
 */
function plainColor(probe: HTMLElement, expr: string): string {
  // an unresolved var() is valid until computed, and then computes to the
  // inherited colour: that is not this expression's colour
  if (expr.includes('var(')) {
    return expr;
  }
  probe.style.color = '';
  probe.style.color = expr;
  if (!probe.style.color) {
    return expr;
  }
  const computed = getComputedStyle(probe).color;
  if (/^rgba?\([\d.,\s]+\)$/.test(computed)) {
    return computed;
  }
  const srgb = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(computed);
  if (!srgb) {
    return expr;
  }
  const [r, g, b] = srgb.slice(1, 4).map((v) => Math.round(Math.min(1, Math.max(0, +v)) * 255));
  const alpha = srgb[4] === undefined ? 1 : +srgb[4];
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+alpha.toFixed(3)})`;
}

/**
 * A theme may derive a colour with color-mix(), which the browser paints but
 * SVG editors and converters do not read. Replace each one in a saved chart
 * with the colour the browser computes for it.
 */
function flattenColorMix(svg: string): string {
  const opener = 'color-mix(';
  if (!svg.includes(opener)) {
    return svg;
  }
  const probe = document.createElement('span');
  probe.style.display = 'none';
  document.body.appendChild(probe);
  try {
    const flattened = new Map<string, string>();
    let out = '';
    let from = 0;
    for (let start = svg.indexOf(opener); start !== -1; start = svg.indexOf(opener, from)) {
      // the matching bracket, whatever the nesting; stop at the end of the attribute
      let end = -1;
      for (let i = start + opener.length, depth = 1; i < svg.length && svg[i] !== '"' && svg[i] !== '<'; i++) {
        if (svg[i] === '(') {
          depth++;
        } else if (svg[i] === ')' && --depth === 0) {
          end = i + 1;
          break;
        }
      }
      if (end === -1) {
        out += svg.slice(from, start + opener.length);
        from = start + opener.length;
        continue;
      }
      const expr = svg.slice(start, end);
      if (!flattened.has(expr)) {
        flattened.set(expr, plainColor(probe, expr));
      }
      out += svg.slice(from, start) + flattened.get(expr);
      from = end;
    }
    return out + svg.slice(from);
  } catch {
    return svg;
  } finally {
    probe.remove();
  }
}

function resolveCssVars(svg: string): string {
  return flattenColorMix(svg.replace(/var\(--[\w-]+\)/g, (match) => {
    try {
      const varName = match.slice(4, -1);
      return getComputedStyle(document.documentElement)
        .getPropertyValue(varName)
        .trim() || match;
    } catch {
      return match;
    }
  }));
}

function resolveCssVarsInSvg(dataUrl: string): string {
  try {
    const utf8Prefix = 'data:image/svg+xml;charset=UTF-8,';
    if (dataUrl.startsWith(utf8Prefix)) {
      const svg = decodeURIComponent(dataUrl.slice(utf8Prefix.length));
      return utf8Prefix + encodeURIComponent(resolveCssVars(svg));
    }

    const b64Prefix = 'data:image/svg+xml;base64,';
    if (dataUrl.startsWith(b64Prefix)) {
      const svg = atob(dataUrl.slice(b64Prefix.length));
      return b64Prefix + btoa(resolveCssVars(svg));
    }
  } catch { }
  return dataUrl;
}

export const download = (href: string, name: string, skipCssVarResolve = false): void => {
  const a = document.createElement('a');
  a.download = name;
  a.href = (!skipCssVarResolve && href.startsWith('data:image/svg+xml')) ? resolveCssVarsInSvg(href) : href;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export function detectWebGL(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl');
  return !!(gl && gl instanceof WebGLRenderingContext);
}

/**
 * https://gist.githubusercontent.com/rosszurowski/67f04465c424a9bc0dae/raw/90ee06c5aa84ab352eb5b233d0a8263c3d8708e5/lerp-color.js
 * A linear interpolator for hexadecimal colors
 * @param {String} a
 * @param {String} b
 * @param {Number} amount
 * @example
 * // returns #7F7F7F
 * lerpColor('#000000', '#ffffff', 0.5)
 * @returns {String}
 */
export function lerpColor(a: string, b: string, amount: number): string {
  const ah = parseInt(a.replace(/#/g, ''), 16),
    ar = ah >> 16, ag = ah >> 8 & 0xff, ab = ah & 0xff,
    bh = parseInt(b.replace(/#/g, ''), 16),
    br = bh >> 16, bg = bh >> 8 & 0xff, bb = bh & 0xff,
    rr = ar + amount * (br - ar),
    rg = ag + amount * (bg - ag),
    rb = ab + amount * (bb - ab);

  return '#' + ((1 << 24) + (rr << 16) + (rg << 8) + rb | 0).toString(16).slice(1);
}