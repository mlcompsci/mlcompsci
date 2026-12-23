// CortexC: a working miniature of the tool. It runs a six-line C program forward,
// then backward, with the stack, the heap and the pointer between them.
import { capH, panel, paragraph, pts, r1, text, tonePattern, wrap } from '../lib/ink.mjs';

const CODE = ['int main(void) {', '  int x = 7;', '  int *p = malloc(8);', '  p[0] = x;', '  p[1] = 4;', '  free(p);', '}'];
// Memory after each executed line. null = not written yet, heap: null = no block.
const STATES = [
  { line: 1, p: false, heap: null },
  { line: 2, p: true, heap: ['?', '?'] },
  { line: 3, p: true, heap: ['7', '?'] },
  { line: 4, p: true, heap: ['7', '4'] },
  { line: 5, p: true, heap: 'freed' },
];
const PLAY = [0, 1, 2, 3, 4, 3, 2, 1]; // forward to free(), then stepping back
const STILL = 3; // shown when animation is off
const SECS = 1.5;

// Visible only while the current state satisfies test(state, playIndex).
function during(test, content, rules) {
  const on = PLAY.map((s, i) => !!test(STATES[s], i));
  const key = on.map(Number).join('');
  if (!on.includes(false)) return content;
  rules.set(key, on);
  return `<g class="v${key}" opacity="${test(STATES[STILL], STILL) ? 1 : 0}">${content}</g>`;
}
const keyframes = (rules) => [...rules].map(([key, on]) => {
  const stops = on.map((v, i) => `${r1(i / on.length * 100)}%{opacity:${+v}}`).join('');
  return `.v${key}{animation:v${key} ${PLAY.length * SECS}s step-end infinite}@keyframes v${key}{${stops}100%{opacity:${+on[0]}}}`;
}).join('\n');

// The source, with the line that just ran highlighted.
function source(rules, { codeX, codeY, codeW, size, lead }) {
  const out = [];
  CODE.forEach((l, i) => {
    const y = codeY + i * lead;
    out.push(text(codeX, y, l, { size, font: 'code' }));
    if (STATES.some((s) => s.line === i)) {
      out.push(during((s) => s.line === i, `<rect class="f-spot" x="${codeX - 10}" y="${r1(y - lead * 0.72)}" width="${codeW}" height="${lead}"/>${text(codeX, y, l, { size, font: 'code', fill: 'k' })}`, rules));
    }
  });

  return out.join('\n');
}

function memory(rules, { stackX, heapX, memY }) {
  const out = [];
  // --- stack frame
  const cw = 76, ch = 46, gap = 12;
  const cell = (x, y, w, name, body) => `<rect class="f-paper s-ink" stroke-width="3" x="${x}" y="${y}" width="${w}" height="${ch}"/>${name ? text(x + 8, y + 17, name, { size: 13, font: 'bold' }) : ''}${body}`;
  const value = (cx, y, v) => text(cx, y + ch / 2 + capH('display', 24) / 2, v, { size: 24, font: 'display', anchor: 'middle' });
  const xY = memY + 14, pY = xY + ch + gap;
  out.push(text(stackX, memY - 2, 'stack', { size: 14, font: 'bold' }), cell(stackX, xY, cw, 'x', value(stackX + cw / 2 + 8, xY, '7')), cell(stackX, pY, cw, 'p', ''));

  // --- heap: a toned ground with one block of two ints on it
  const hw = 104, hh = ch * 2 + gap + 28, hy = memY + 14, bx = heapX + 26, bw = 54, b0 = hy + 12;
  out.push(text(heapX, memY - 2, 'heap', { size: 14, font: 'bold' }), `<rect x="${heapX}" y="${hy}" width="${hw}" height="${hh}" fill="url(#tone)"/><rect class="n s-ink" stroke-width="3" x="${heapX}" y="${hy}" width="${hw}" height="${hh}"/>`);
  const b1 = b0 + ch, mid = bx + bw / 2;
  out.push(during((s) => Array.isArray(s.heap), cell(bx, b0, bw, '', '') + cell(bx, b1, bw, '', ''), rules));
  for (const [k, y] of [[0, b0], [1, b1]]) {
    for (const v of new Set(STATES.flatMap((s) => (Array.isArray(s.heap) ? [s.heap[k]] : [])))) {
      out.push(during((s) => Array.isArray(s.heap) && s.heap[k] === v, value(mid, y, v), rules));
    }
  }
  out.push(during((s) => s.heap === 'freed', `<rect class="f-paper s-ink" stroke-width="2.5" stroke-dasharray="6 5" x="${bx}" y="${b0}" width="${bw}" height="${ch * 2}"/>${text(mid, b1 + 5, 'freed', { size: 14, font: 'bold', anchor: 'middle' })}`, rules));

  // --- the pointer
  const ox = stackX + cw / 2 + 8, oy = pY + ch / 2, tx = bx - 3, ty = b0 + ch / 2;
  const curve = `M${ox} ${oy}C${r1(ox + 52)} ${oy} ${r1(tx - 46)} ${ty} ${tx - 9} ${ty}`;
  const head = `<path class="f-ink" d="M${tx - 12} ${ty - 7.5}L${tx} ${ty}L${tx - 12} ${ty + 7.5}Z"/>`;
  out.push(during((s) => !s.p, value(ox, pY, '?'), rules));
  out.push(during((s) => s.p && s.heap !== 'freed', `<path class="n s-paper" stroke-width="9" d="${curve}"/><path class="n s-ink" stroke-width="3.5" d="${curve}"/>${head}`, rules));
  out.push(during((s) => s.heap === 'freed', `<path class="n s-paper" stroke-width="9" d="${curve}"/><path class="n s-ink" stroke-width="3.5" stroke-dasharray="7 6" d="${curve}"/>${head}`, rules));
  out.push(during((s) => s.p, `<circle class="f-ink" cx="${ox}" cy="${oy}" r="6"/>`, rules));
  return out.join('\n');
}

// Step controls: which way we are going, and how far along.
function controls(rules, x, y) {
  const back = (i) => i > 4;
  const tri = (cx, dir, cls) => `<path class="${cls} s-ink j" stroke-width="3" d="M${cx - dir * 7} ${y - 10}V${y + 10}L${cx + dir * 11} ${y}Z"/>`;
  let out = tri(x + 12, -1, 'f-paper') + tri(x + 48 + STATES.length * 20, 1, 'f-paper')
    + during((_, i) => back(i), tri(x + 12, -1, 'f-spot'), rules) + during((_, i) => !back(i), tri(x + 48 + STATES.length * 20, 1, 'f-spot'), rules);
  STATES.forEach((s, k) => {
    const cx = x + 40 + k * 20;
    out += `<circle class="f-paper s-ink" stroke-width="2.5" cx="${cx}" cy="${y}" r="5"/>` + during((st) => st === s, `<circle class="f-ink" cx="${cx}" cy="${y}" r="6.2"/>`, rules);
  });
  return out;
}

const find = (P) => P.projects.find((p) => p.id === 'cortexc');
export const alt = (P) => { const p = find(P); return `${p.title}, ${p.role}. ${p.desc} The panel steps a small C program forward and back, showing the stack, the heap and a pointer between them.`; };

export function cortexc(P, mode) {
  const p = find(P), W = 846, H = 316, rules = new Map();
  const mass = [[0, 0], [352, 0], [300, H], [0, H]];
  const lines = wrap(p.desc, 256, 16);
  const body = `<polygon class="f-ink" points="${pts(mass)}"/>
${text(34, 48, p.role, { size: 15, font: 'bold', fill: 'msoft' })}
${text(32, 98, p.title, { size: 44, font: 'display', fill: 'paper' })}
${paragraph(34, 136, lines, 24, { size: 16, fill: 'paper' })}
${text(34, H - 30, p.tech.join(' / '), { size: 14, font: 'bold', fill: 'msoft' })}
${source(rules, { codeX: 378, codeY: 72, codeW: 210, size: 18, lead: 31 })}
${memory(rules, { stackX: 616, heapX: 718, memY: 56 })}
${controls(rules, 616, 258)}`;
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body', 'code'], css: keyframes(rules), defs: tonePattern('tone'), body });
}

export function cortexcNarrow(P, mode) {
  const p = find(P), W = 360, rules = new Map();
  const lines = wrap(p.desc, W - 48, 16);
  const cut = 116 + lines.length * 23 + 54;
  const mass = [[0, 0], [W, 0], [W, cut - 26], [0, cut]];
  const code0 = cut + 40, mem = code0 + (CODE.length - 1) * 27 + 46, k = 1.2;
  const H = Math.round(mem + 162 * k + 22);
  const body = `<polygon class="f-ink" points="${pts(mass)}"/>
${text(24, 40, p.role, { size: 14.5, font: 'bold', fill: 'msoft' })}
${text(22, 84, p.title, { size: 40, font: 'display', fill: 'paper' })}
${paragraph(24, 116, lines, 23, { size: 16, fill: 'paper' })}
${text(24, 116 + lines.length * 23 + 12, p.tech.join(' / '), { size: 14, font: 'bold', fill: 'msoft' })}
${source(rules, { codeX: 34, codeY: code0, codeW: W - 48, size: 18, lead: 27 })}
<g transform="translate(24 ${mem}) scale(${k})">${memory(rules, { stackX: 0, heapX: 104, memY: 0 })}</g>
<g transform="translate(${W - 80} ${mem + 26}) scale(1.02)">${controlsColumn(rules)}</g>`;
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body', 'code'], css: keyframes(rules), defs: tonePattern('tone'), body });
}

function controlsColumn(rules) {
  const back = (i) => i > 4;
  const tri = (cy, dir, cls) => `<path class="${cls} s-ink j" stroke-width="3" d="M20 ${cy - dir * 7}H40L30 ${cy + dir * 11}Z"/>`;
  let out = tri(10, -1, 'f-paper') + tri(138, 1, 'f-paper') + during((_, i) => back(i), tri(10, -1, 'f-spot'), rules) + during((_, i) => !back(i), tri(138, 1, 'f-spot'), rules);
  STATES.forEach((s, k) => {
    out += `<circle class="f-paper s-ink" stroke-width="2.5" cx="30" cy="${36 + k * 19}" r="5"/>` + during((st) => st === s, `<circle class="f-ink" cx="30" cy="${36 + k * 19}" r="6.2"/>`, rules);
  });
  return out;
}
