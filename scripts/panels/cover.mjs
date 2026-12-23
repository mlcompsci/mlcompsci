// Cover: my name in cover lettering, over the dependency parse of my own tagline.
import { capH, focusLines, panel, paragraph, pts, r1, text, textW, tone, wrap } from '../lib/ink.mjs';

// Nesting height of each arc: one more than the tallest arc it encloses.
function levels(arcs) {
  const span = (a) => [Math.min(a.head, a.dep), Math.max(a.head, a.dep)];
  const sorted = [...arcs].sort((a, b) => (span(a)[1] - span(a)[0]) - (span(b)[1] - span(b)[0]));
  for (const a of sorted) {
    const [l, r] = span(a);
    const inside = sorted.filter((b) => b !== a && b.level && span(b)[0] >= l && span(b)[1] <= r);
    a.level = 1 + Math.max(0, ...inside.map((b) => b.level));
  }
  return arcs;
}

function readParse({ tokens, arcs, root }) {
  const find = (t) => {
    const i = tokens.findIndex((x) => x.replace(/[,.]$/, '') === t);
    if (i < 0) throw new Error(`parse: "${t}" is not one of the tokens`);
    return i;
  };
  const list = levels(arcs.map(([head, label, dep]) => ({ head: find(head), dep: find(dep), label })));
  const incoming = new Set(list.map((a) => a.dep));
  if (list.length !== tokens.length - 1 || incoming.size !== list.length || incoming.has(find(root))) {
    throw new Error('parse: not a tree (every word except the root needs exactly one head)');
  }
  return { tokens, arcs: list, root: find(root) };
}

// The order an arc-standard parser would add the arcs: a word is attached once
// everything below it is attached. Used to draw the tree the way it is built.
function buildOrder(arcs, root) {
  const out = [];
  const visit = (h) => arcs.filter((a) => a.head === h).sort((a, b) => Math.abs(a.dep - h) - Math.abs(b.dep - h) || a.dep - b.dep)
    .forEach((a) => { visit(a.dep); out.push(a); });
  visit(root);
  return out;
}

// The tree is pencilled in from the first frame, then inked arc by arc, so the cover
// is complete even if nothing animates.
const CSS = `
.pencil{opacity:.22}
.arc{stroke-dasharray:1;animation:draw .5s cubic-bezier(.4,0,.2,1) both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.pop{animation:pop .25s ease-out both}
@keyframes pop{from{opacity:0}to{opacity:1}}
.mark{transform-box:fill-box;transform-origin:0 50%;animation:mark .45s cubic-bezier(.3,0,.1,1) both}
@keyframes mark{from{transform:scaleX(0)}to{transform:none}}
.lit{fill:#0b0b0d;animation:lit .15s both}
@keyframes lit{from{fill:var(--ink)}to{fill:#0b0b0d}}`;

// Cover lettering: a spot-colour halo to lift it off the focus lines, a hard white drop, then ink.
function lettering(x, baseline, name, size) {
  const d = size * 0.042, spacing = size * SPACING;
  const at = (off, cls, stroke) => `<text class="display ${cls} j" x="${r1(x + off)}" y="${r1(baseline + off)}" font-size="${r1(size)}" letter-spacing="${r1(spacing)}" stroke-width="${r1(size * stroke)}">${name}</text>`;
  return at(0, 'f-spot s-spot', 0.2) + at(d, 'f-spot s-spot', 0.2) + at(d, 'f-w s-k', 0.036) + at(0, 'f-k s-k', 0.012);
}
const SPACING = 0.022;
const nameWidth = (name) => textW(name, 1, 'display', SPACING);

const clean = (t) => t.replace(/[,.]$/, '');
const T0 = 0.35, STEP = 0.2;

// The slanted colour area with its screentone, focus lines, name and role strip.
function colourArea(P, W, edgeL, edgeR, { nameX, nameTop, nameW, lines, dots, role }) {
  const edge = (x) => edgeL + (x / W) * (edgeR - edgeL);
  const area = [[0, 0], [W, 0], [W, edgeR], [0, edgeL]];
  const size = nameW / nameWidth(P.name);
  const tilt = Math.atan((edgeR - edgeL) / W) * 180 / Math.PI;
  const rw = textW(P.cover.role, role.size, 'display'), sw = textW(P.cover.school, role.size * 0.8, 'bold');
  const rh = role.size * 1.9, pad = role.size * 0.9;
  return {
    defs: `<clipPath id="cov"><polygon points="${pts(area)}"/></clipPath>`,
    svg: `<polygon class="f-spot" points="${pts(area)}"/><g clip-path="url(#cov)">
${tone(0, edgeR - dots.h, W, edgeL + 8, (x, y) => (y - edge(x) + dots.h) / (dots.h * 1.25) * (0.4 + 0.6 * x / W), { pitch: dots.pitch, max: 0.44, cls: 's-k' })}
<path class="f-k" d="${focusLines(lines.cx, lines.cy, lines.rx, lines.ry, lines)}"/></g>
${lettering(nameX, nameTop + capH('display', size), P.name, size)}
<path class="s-ink" stroke-width="3" d="M0 ${edgeL}L${W} ${edgeR}"/>
<g transform="translate(${nameX} ${r1(edge(nameX) - rh / 2)}) rotate(${tilt.toFixed(2)})"><rect class="f-k s-ink" stroke-width="3" width="${r1(rw + sw + pad * 2.8)}" height="${r1(rh)}"/>
${text(pad, rh / 2 + capH('display', role.size) / 2, P.cover.role, { size: role.size, font: 'display', fill: 'spot' })}${text(pad * 1.8 + rw, rh / 2 + capH('bold', role.size * 0.8) / 2, P.cover.school, { size: role.size * 0.8, font: 'bold', fill: 'w' })}</g>`,
  };
}

// One arc: the pencil line, then the ink that draws over it at time t.
const inked = (line, head, width, t) => `<g class="pencil"><path class="n s-ink" stroke-width="${width}" d="${line}"/><path class="f-ink" d="${head}"/></g>
<path class="n s-ink arc" pathLength="1" style="animation-delay:${t.toFixed(2)}s" stroke-width="${width}" d="${line}"/>
<path class="f-ink pop" style="animation-delay:${(t + 0.35).toFixed(2)}s" d="${head}"/>`;

// Where each arc leaves its head: arrows land on a word's centre, so departures
// step outward from it, nested arcs furthest out.
function departures(arcs, first, step) {
  const at = new Map();
  for (const head of new Set(arcs.map((a) => a.head))) {
    for (const side of [-1, 1]) {
      arcs.filter((a) => a.head === head && Math.sign(a.dep - head) === side)
        .sort((a, b) => Math.abs(b.dep - head) - Math.abs(a.dep - head))
        .forEach((a, k) => at.set(a, side * (first + k * step)));
    }
  }
  return at;
}

export function cover(P, mode) {
  const W = 846, H = 478;
  const { tokens, arcs, root } = readParse(P.cover.parse);
  const isMarked = (t) => P.cover.parse.mark.includes(clean(t));
  const area = colourArea(P, W, 264, 212, {
    nameX: 44, nameTop: 58, nameW: 752, role: { size: 20 }, dots: { h: 96, pitch: 9 },
    lines: { cx: W * 0.5, cy: 120, rx: 372, ry: 98, n: 150, seed: 5, width: 0.011, jitter: 0.5 },
  });
  const body = [area.svg];

  // --- the sentence, set to the full measure
  const x0 = 34, x1 = W - 34, baseline = 416;
  const gap = (i, s) => (i === tokens.length - 1 ? 0 : /^’/.test(tokens[i + 1]) ? s * 0.2 : s * 0.44);
  const natural = (s) => tokens.reduce((w, t, i) => w + textW(t, s, 'bold') + gap(i, s), 0);
  const fs = (x1 - x0) / natural(1);
  const pos = [];
  tokens.reduce((x, t, i) => {
    const w = textW(clean(t), fs, 'bold');
    pos.push({ x, w, cx: x + w / 2 });
    return x + textW(t, fs, 'bold') + gap(i, fs);
  }, x0);

  const order = buildOrder(arcs, root);
  tokens.forEach((t, i) => {
    if (isMarked(t)) body.push(`<rect class="f-spot mark" style="animation-delay:${(T0 + order.length * STEP + 0.2).toFixed(2)}s" x="${r1(pos[i].x - 4)}" y="${r1(baseline - fs * 0.88)}" width="${r1(pos[i].w + 8)}" height="${r1(fs * 1.22)}"/>`);
    // The ink word sits under the highlight's timing: black on yellow once marked, in both themes.
    body.push(text(pos[i].x, baseline, t, { size: fs, font: 'bold', cls: isMarked(t) ? 'lit' : '', attrs: isMarked(t) ? `style="animation-delay:${(T0 + order.length * STEP + 0.3).toFixed(2)}s"` : '' }));
  });

  const top = baseline - fs - 5, rise = (l) => 9 + l * 21.5;
  const leave = departures(arcs, 9.5, 7);
  let labels = '';
  order.forEach((a, n) => {
    const hx = pos[a.head].cx + leave.get(a), dx = pos[a.dep].cx, y = top - rise(a.level);
    const s = Math.sign(dx - hx), r = Math.min(15, Math.abs(dx - hx) / 2);
    const t = T0 + n * STEP, mid = (hx + dx) / 2, lw = textW(a.label, 11.5, 'bold');
    const line = `M${r1(hx)} ${r1(top)}V${r1(y + r)}Q${r1(hx)} ${r1(y)} ${r1(hx + s * r)} ${r1(y)}H${r1(dx - s * r)}Q${r1(dx)} ${r1(y)} ${r1(dx)} ${r1(y + r)}V${r1(top - 5)}`;
    body.push(inked(line, `M${r1(dx - 5)} ${r1(top - 8)}h10L${r1(dx)} ${r1(top + 1)}Z`, 2.4, t));
    labels += `<g><rect class="f-paper" x="${r1(mid - lw / 2 - 3)}" y="${r1(y - 7)}" width="${r1(lw + 6)}" height="14"/>${text(mid, y + 4, a.label, { size: 11.5, font: 'bold', anchor: 'middle' })}</g>`;
  });
  body.push(labels, text(x0, 452, P.cover.note, { size: 14.5, fill: 'soft' }));

  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: CSS, defs: area.defs, body: body.join('\n') });
}

// Phone version: the sentence runs down the page and the arcs lean out to the right.
export function coverNarrow(P, mode) {
  const W = 360, ROW = 28, Y0 = 206;
  const { tokens, arcs, root } = readParse(P.cover.parse);
  const isMarked = (t) => P.cover.parse.mark.includes(clean(t));
  const area = colourArea(P, W, 152, 128, {
    nameX: 20, nameTop: 34, nameW: 322, role: { size: 15 }, dots: { h: 62, pitch: 7 },
    lines: { cx: W * 0.5, cy: 62, rx: 158, ry: 50, n: 90, seed: 5, width: 0.014, jitter: 0.5, reach: 420 },
  });
  const note = wrap(P.cover.note, W - 40, 14.5);
  const H = Y0 + (tokens.length - 1) * ROW + 40 + note.length * 20;
  const fs = 18, wordR = 118, left = wordR + 10;
  const cy = tokens.map((_, i) => Y0 + i * ROW);
  const body = [area.svg];
  const order = buildOrder(arcs, root);
  tokens.forEach((t, i) => {
    const w = textW(t, fs, 'bold');
    if (isMarked(t)) body.push(`<rect class="f-spot mark" style="animation-delay:${(T0 + order.length * STEP + 0.2).toFixed(2)}s" x="${r1(wordR - w - 6)}" y="${r1(cy[i] - 11.5)}" width="${r1(w + 12)}" height="23"/>`);
    body.push(text(wordR, cy[i] + capH('bold', fs) / 2, t, { size: fs, font: 'bold', anchor: 'end', cls: isMarked(t) ? 'lit' : '', attrs: isMarked(t) ? `style="animation-delay:${(T0 + order.length * STEP + 0.3).toFixed(2)}s"` : '' }));
  });
  const leave = departures(arcs, 6, 4.5);
  // Columns are spaced so the widest label of one level clears the next.
  const column = (l) => left + (l === 1 ? 38 : 97 + (l - 2) * 45);
  let labels = '';
  order.forEach((a, n) => {
    const hy = cy[a.head] + leave.get(a), dy = cy[a.dep], x = column(a.level);
    const s = Math.sign(dy - hy), r = Math.min(13, Math.abs(dy - hy) / 2), t = T0 + n * STEP;
    const mid = (hy + dy) / 2, lw = textW(a.label, 12.5, 'bold');
    const line = `M${left} ${r1(hy)}H${x - r}Q${x} ${r1(hy)} ${x} ${r1(hy + s * r)}V${r1(dy - s * r)}Q${x} ${r1(dy)} ${x - r} ${r1(dy)}H${left + 6}`;
    body.push(inked(line, `M${left + 9} ${r1(dy - 5)}v10L${left} ${r1(dy)}Z`, 2.2, t));
    labels += `<g><rect class="f-paper" x="${r1(x - lw / 2 - 2)}" y="${r1(mid - 8)}" width="${r1(lw + 4)}" height="16"/>${text(x, mid + 4.5, a.label, { size: 12.5, font: 'bold', anchor: 'middle' })}</g>`;
  });
  body.push(labels, paragraph(20, H - 20 - (note.length - 1) * 20, note, 20, { size: 14.5, fill: 'soft' }));
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: CSS, defs: area.defs, body: body.join('\n') });
}

export const alt = (P) => `${P.name}, ${P.cover.role}, ${P.cover.school}. “${P.cover.parse.tokens.join(' ').replace(' ’', '’')}” ${P.cover.note}`;
