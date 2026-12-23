// Stack: three bands of poster type, each set as large as its line allows.
import { capH, panel, pts, r1, text, textW } from '../lib/ink.mjs';

const BANDS = [
  { bg: 'spot', fg: 'k' },
  { bg: 'ink', fg: 'paper' },
  { bg: 'paper', fg: 'ink' },
];
export const alt = (P) => `Tools I use. ${P.stack.map((r) => `${r.label}: ${r.items.join(', ')}`).join('. ')}.`;

// One line of items, justified between x0 and x1 with a slash between each pair.
function row(items, x0, x1, y, size, fill) {
  const words = items.reduce((w, s) => w + textW(s, size, 'display'), 0);
  const gap = (x1 - x0 - words) / Math.max(1, items.length - 1);
  let x = x0, out = '';
  items.forEach((s, i) => {
    out += text(x, y, s, { size, font: 'display', fill });
    x += textW(s, size, 'display');
    if (i < items.length - 1) {
      const c = x + gap / 2, h = capH('display', size);
      out += `<path class="s-${fill}" stroke-width="2.4" d="M${r1(c - h * 0.2)} ${r1(y + h * 0.12)}L${r1(c + h * 0.2)} ${r1(y - h * 1.12)}"/>`;
    }
    x += gap;
  });
  return out;
}

const band = (i, y0, y1, W, tilt, last) => {
  const s = BANDS[i % BANDS.length], a = i % 2 ? -tilt : tilt, b = -a;
  const top = i ? [[0, y0 + a], [W, y0 + b]] : [[0, 0], [W, 0]], bottom = last ? [[W, y1], [0, y1]] : [[W, y1 + a], [0, y1 + b]];
  return `<polygon class="f-${s.bg}" points="${pts([...top, ...bottom])}"/>`;
};

export function stack(P, mode) {
  const W = 846, x0 = 34, x1 = W - 34, tilt = 7;
  let y = 0, body = '';
  const parts = P.stack.map((r) => {
    const size = Math.min(33, (x1 - x0) / (textW(r.items.join(''), 1, 'display') + (r.items.length - 1) * 1.15));
    const h = Math.round(size * 0.73 + 76), part = { ...r, size, y, h };
    y += h;
    return part;
  });
  parts.forEach((r, i) => {
    const s = BANDS[i % BANDS.length], last = i === parts.length - 1;
    body += band(i, r.y, r.y + r.h, W, tilt, last)
      + text(x0 + 1, r.y + 35, r.label, { size: 14.5, font: 'bold', fill: s.fg })
      + row(r.items, x0, x1, r.y + r.h - 21, r.size, s.fg);
  });
  return panel({ w: W, h: y, mode, title: alt(P), fonts: ['display', 'bold'], body });
}

export function stackNarrow(P, mode) {
  const W = 360, x0 = 22, tilt = 6, size = 21, lead = 34;
  let y = 0, body = '';
  const parts = P.stack.map((r) => {
    const lines = [[]];
    let w = 0;
    for (const item of r.items) {
      const iw = textW(item, size, 'display') + 26;
      if (w && w + iw - 26 > W - 2 * x0) { lines.push([]); w = 0; }
      lines.at(-1).push(item); w += iw;
    }
    const part = { ...r, lines, y, h: 62 + lines.length * lead };
    y += part.h;
    return part;
  });
  parts.forEach((r, i) => {
    const s = BANDS[i % BANDS.length];
    body += band(i, r.y, r.y + r.h, W, tilt, i === parts.length - 1) + text(x0 + 1, r.y + 36, r.label, { size: 15, font: 'bold', fill: s.fg });
    r.lines.forEach((l, k) => { body += row(l, x0, x0 + l.reduce((n, t) => n + textW(t, size, 'display'), 0) + (l.length - 1) * 26, r.y + 68 + k * lead, size, s.fg); });
  });
  return panel({ w: W, h: y, mode, title: alt(P), fonts: ['display', 'bold'], body });
}
