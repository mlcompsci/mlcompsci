// The drawing kit: themes, embedded fonts, exact text widths, screentone.
// The look follows my avatar: black ink, white paper, dot screentone, one spot colour.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FONT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'fonts');
const METRICS = JSON.parse(readFileSync(join(FONT_DIR, 'metrics.json'), 'utf8'));

// ink/paper swap in dark mode; spot-colour areas always carry black (k) and white (w).
// msoft is secondary text on a solid ink mass.
export const THEMES = {
  light: { paper: '#ffffff', ink: '#0b0b0d', soft: '#4d5058', msoft: '#b9bec7', spot: '#ffc814', sky: '#0b0b0d' },
  dark: { paper: '#0d1117', ink: '#f1f3f5', soft: '#a9b1bb', msoft: '#434a54', spot: '#ffc814', sky: '#0d1117' },
};

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const r1 = (n) => Math.round(n * 10) / 10;
export const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- text

const FALLBACK = {
  display: `'Arial Black', Impact, sans-serif`,
  body: `'Segoe UI', -apple-system, Helvetica, Arial, sans-serif`,
  bold: `'Segoe UI', -apple-system, Helvetica, Arial, sans-serif`,
  code: `ui-monospace, Consolas, Menlo, monospace`,
};
const WEIGHT = { display: 400, body: 500, bold: 800, code: 500 };

export const capH = (font, size) => METRICS[font].cap * size;
export function textW(str, size, font = 'body', spacing = 0) {
  const { widths } = METRICS[font];
  let w = 0;
  for (const ch of str) {
    if (!(ch in widths)) throw new Error(`"${ch}" is not in the ${font} font subset ("${str}")`);
    w += widths[ch];
  }
  return w * size + spacing * [...str].length;
}

export function wrap(str, maxW, size, font = 'body') {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textW(next, size, font) > maxW) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// fill is a colour class: ink, paper, soft, spot, k (always black), w (always white).
export function text(x, y, str, { size = 14, font = 'body', fill = 'ink', anchor, cls = '', spacing, attrs = '' } = {}) {
  textW(str, size, font); // throws on glyphs the embedded subset doesn't have
  return `<text class="${font} f-${fill}${cls ? ` ${cls}` : ''}" x="${r1(x)}" y="${r1(y)}" font-size="${r1(size)}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}${attrs ? ` ${attrs}` : ''}>${esc(str)}</text>`;
}

export const paragraph = (x, y, lines, lead, opts) => lines.map((l, i) => text(x, y + i * lead, l, opts)).join('');

// ---------------------------------------------------------------- screentone

// Dots on a 45-degree screen whose radius follows shade(x, y) in 0..1.
// Radii are bucketed so each bucket is one compact path of round-capped points.
export function tone(x0, y0, x1, y1, shade, { pitch = 7, max = 0.62, cls = 's-ink', steps = 9 } = {}) {
  const buckets = new Map();
  const half = pitch / 2;
  for (let row = 0, y = y0; y <= y1; row++, y += half) {
    for (let x = x0 + (row % 2 ? half : 0); x <= x1; x += pitch) {
      const k = Math.round(Math.max(0, Math.min(1, shade(x, y))) * steps);
      if (!k) continue;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(`M${r1(x)} ${r1(y)}h.01`);
    }
  }
  return [...buckets].sort((a, b) => a[0] - b[0]).map(([k, d]) =>
    `<path class="dot ${cls}" stroke-width="${r1((k / steps) * max * pitch * 2)}" d="${d.join('')}"/>`).join('');
}

// Flat screentone as a pattern fill. Returns the <pattern> definition.
export const tonePattern = (id, { pitch = 6, r = 1.15, cls = 'f-ink' } = {}) =>
  `<pattern id="${id}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse"><circle class="${cls}" cx="${pitch / 4}" cy="${pitch / 4}" r="${r}"/><circle class="${cls}" cx="${pitch * 0.75}" cy="${pitch * 0.75}" r="${r}"/></pattern>`;

// Manga focus lines: ink wedges running from outside the frame toward an ellipse.
export function focusLines(cx, cy, rx, ry, { n = 90, seed = 1, reach = 900, from = 0, to = Math.PI * 2, width = 0.02, jitter = 0.35 } = {}) {
  const rand = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = from + ((i + rand() * 0.8) / n) * (to - from);
    const w = width * (0.25 + rand());
    const k = 1 + rand() * jitter;
    const tip = [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
    const p = (b) => `${r1(cx + Math.cos(b) * reach)} ${r1(cy + Math.sin(b) * reach)}`;
    d += `M${r1(tip[0])} ${r1(tip[1])}L${p(a - w)}L${p(a + w)}Z`;
  }
  return d;
}

// ---------------------------------------------------------------- document

const vars = (t) => Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(';');

// mode "light" / "dark" pins the theme; "auto" follows the reader's colour scheme.
export function panel({ w, h, title, mode, fonts, defs = '', css = '', body, frame = 3 }) {
  const theme = mode === 'auto'
    ? `:root{${vars(THEMES.light)}}@media (prefers-color-scheme:dark){:root{${vars(THEMES.dark)}}}`
    : `:root{${vars(THEMES[mode])}}`;
  const faces = fonts.map((f) => `@font-face{font-family:mli-${f};font-weight:${WEIGHT[f]};src:url(data:font/woff2;base64,${readFileSync(join(FONT_DIR, `${f}.woff2`)).toString('base64')}) format("woff2")}
.${f}{font-family:mli-${f},${FALLBACK[f]};font-weight:${WEIGHT[f]}}`).join('\n');
  const used = `${body}${defs}`;
  for (const f of Object.keys(FALLBACK)) {
    if (!fonts.includes(f) && new RegExp(`class="${f} `).test(used)) throw new Error(`"${title}" uses the ${f} font without embedding it`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
<style>
${theme}
${faces}
text{font-kerning:none;font-synthesis:none;white-space:pre}
.f-ink{fill:var(--ink)}.f-paper{fill:var(--paper)}.f-soft{fill:var(--soft)}.f-msoft{fill:var(--msoft)}.f-spot{fill:var(--spot)}.f-sky{fill:var(--sky)}.f-k{fill:#0b0b0d}.f-w{fill:#fff}
.s-ink{stroke:var(--ink)}.s-paper{stroke:var(--paper)}.s-soft{stroke:var(--soft)}.s-spot{stroke:var(--spot)}.s-k{stroke:#0b0b0d}.s-w{stroke:#fff}
.n{fill:none}.dot{fill:none;stroke-linecap:round}.j{stroke-linejoin:round;stroke-linecap:round}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs><clipPath id="page"><rect width="${w}" height="${h}"/></clipPath>${defs}</defs>
<rect class="f-paper" width="${w}" height="${h}"/>
<g clip-path="url(#page)">
${body}
</g>
<rect class="n s-ink" x="${frame / 2}" y="${frame / 2}" width="${w - frame}" height="${h - frame}" stroke-width="${frame}"/>
</svg>
`;
}

// Narration box, the comic-page caption: a solid slab with the panel's name on it.
export function caption(x, y, str, { size = 17, bg = 'ink', fg = 'paper', padX = 14, h = 34 } = {}) {
  const w = textW(str, size, 'display') + padX * 2;
  return { w, svg: `<rect class="f-${bg}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${h}"/>${text(x + padX, y + h / 2 + capH('display', size) / 2, str, { size, font: 'display', fill: fg })}` };
}
