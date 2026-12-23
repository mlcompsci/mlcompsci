// Produce Identifier: five of the model's 25 real classes on a shelf, with the
// classifier's frame moving from one to the next and naming each.
import { panel, paragraph, pts, r1, text, textW, tone, wrap } from '../lib/ink.mjs';

// Each drawing is about 100 units tall and centred on 0,0. body: outline; ink: solid
// black; extra: details on top. shade: how far the light side is offset from the body.
const DRAW = {
  pear: {
    group: 'fruit',
    under: '<path class="n s-k j" stroke-width="5.5" d="M0-30C0-40 3-46 9-51"/><path class="f-k s-k j" stroke-width="2" d="M4-39C10-55 29-56 38-47C30-35 14-32 4-39Z"/>',
    body: 'M0-32C11-32 16-23 18-11C20 4 37 10 37 29C37 47 20 54 0 54C-20 54-37 47-37 29C-37 10-20 4-18-11C-16-23-11-32 0-32Z',
    extra: '<path class="n s-k j" stroke-width="2.6" d="M-26 27C-26 18-20 13-14 8"/>',
  },
  eggplant: {
    group: 'vegetable', solid: true,
    under: '',
    body: 'M-8-24C-22-14-36 6-32 28C-28 47-11 56 6 54C27 52 39 34 34 13C30-6 16-14 9-26Z',
    extra: `<path class="n s-w j" stroke-width="5" d="M-22 26C-24 13-19 2-12-6"/><circle class="f-w" cx="-19.5" cy="36" r="2.8"/>
<path class="n s-k j" stroke-width="9" d="M1-32C2-42 7-47 14-50"/><path class="n s-w j" stroke-width="3" d="M2-34C3-42 8-46 13-48.500"/>
<path class="f-w s-k j" stroke-width="3" d="M-17-22C-13-34 11-37 17-25C19-18 25-13 29-11C21-7 13-10 8-16C7-8 3-3-2 0C-4-6-6-10-8-15C-13-9-21-7-28-9C-23-12-19-17-17-22Z"/>`,
  },
  lemon: {
    group: 'fruit',
    under: '<path class="f-k s-k j" stroke-width="2" d="M24-32C28-47 44-54 56-50C54-37 40-27 24-32Z"/>',
    body: 'M-49 20C-46 13-43 9-40 1C-34-20-14-34 9-32C22-31 31-26 37-18C42-15 47-15 51-12C49-6 46-3 45 4C41 26 22 41-1 41C-15 41-27 36-35 27C-40 25-46 25-49 20Z',
    extra: '<path class="dot s-k" stroke-width="3" d="M-20-4h.01M-8-12h.01M-12 6h.01M2-2h.01M-24 11h.01M4-17h.01"/>',
  },
  carrot: {
    group: 'vegetable', turn: 24,
    under: '<path class="n s-k j" stroke-width="7.5" d="M0-34C-3-45-11-52-20-54M0-34C-1-46 0-54 2-64M0-34C4-44 12-50 21-50"/>',
    body: 'M-22-20C-25-32-12-37 0-37C12-37 25-32 22-20C18 10 9 38 2 56C1 59-1 59-2 56C-9 38-18 10-22-20Z',
    extra: '<path class="n s-k j" stroke-width="2.8" d="M-21-10H-9M20-1H9M-17 9H-7M14 20H6M-9 31H-3"/>',
  },
  watermelon: {
    group: 'fruit', turn: -14,
    under: '<path class="f-k s-k j" stroke-width="4" d="M-54-18H54A54 54 0 0 1-54-18Z"/><path class="f-w" d="M-46-16.500H46A46 46 0 0 1-46-16.500Z"/>',
    body: 'M-38-16.500H38A38 38 0 0 1-38-16.500Z',
    extra: '<path class="n s-k j" stroke-width="4.4" d="M-21-6l1.500 3.500M-3-7v4M16-6l-1.500 3.500M-11 4l1 3.500M7 4l-.5 3.500"/>',
  },
};

const ORDER = ['pear', 'eggplant', 'lemon', 'carrot', 'watermelon'];
const SECS = 1.9;
const HOLD = 0.8; // share of each beat the frame spends resting on an item

function sketch(name) {
  const d = DRAW[name];
  return `<g${d.turn ? ` transform="rotate(${d.turn})"` : ''}>${d.under}
<path class="${d.solid ? 'f-k' : 'f-w'} s-k j" stroke-width="3.6" d="${d.body}"/>
${d.solid ? '' : `<g clip-path="url(#c-${name})"><rect x="-60" y="-60" width="120" height="120" fill="url(#ktone)" mask="url(#m-${name})"/></g><path class="n s-k j" stroke-width="3.6" d="${d.body}"/>`}${d.extra}</g>`;
}
const sketchDefs = `<pattern id="ktone" width="5" height="5" patternUnits="userSpaceOnUse"><circle class="f-k" cx="1.250" cy="1.250" r="1.080"/><circle class="f-k" cx="3.750" cy="3.750" r="1.080"/></pattern>`
  + ORDER.filter((n) => !DRAW[n].solid).map((n) => `<clipPath id="c-${n}"><path d="${DRAW[n].body}"/></clipPath><mask id="m-${n}" maskUnits="userSpaceOnUse" x="-70" y="-70" width="140" height="140"><rect x="-70" y="-70" width="140" height="140" fill="#fff"/><path d="${DRAW[n].body}" transform="translate(-13 -8)" fill="#000"/></mask>`).join('');

// Every item keeps its label; the one being classified gets the frame and a solid tag.
function shelf(spots, k, labelSize) {
  const n = spots.length, total = n * SECS;
  const css = [], out = [];
  spots.forEach(({ x, y }, i) => {
    const name = ORDER[i], { group } = DRAW[name], ly = y + 58 * k + labelSize + 13;
    const w = Math.max(textW(name, labelSize, 'bold'), textW(group, labelSize - 2, 'body')) + 18;
    const a = r1(i / n * 100), b = r1((i + HOLD) / n * 100); // named only while the frame rests on it
    css.push(`.on${i}{animation:on${i} ${total}s step-end infinite}@keyframes on${i}{0%{opacity:${i ? 0 : 1}}${i ? `${a}%{opacity:1}` : ''}${b}%{opacity:0}100%{opacity:${i ? 0 : 1}}}`);
    out.push(`<g transform="translate(${x} ${y}) scale(${k})">${sketch(name)}</g>
${text(x, ly, name, { size: labelSize, font: 'bold', fill: 'k', anchor: 'middle' })}${text(x, ly + labelSize + 2, group, { size: labelSize - 1.5, fill: 'k', anchor: 'middle' })}
<g class="on${i}" opacity="${i ? 0 : 1}"><rect class="f-k" x="${r1(x - w / 2)}" y="${r1(ly - labelSize - 3)}" width="${r1(w)}" height="${r1(labelSize * 2 + 12)}"/>
${text(x, ly, name, { size: labelSize, font: 'bold', fill: 'spot', anchor: 'middle' })}${text(x, ly + labelSize + 2, group, { size: labelSize - 1.5, fill: 'w', anchor: 'middle' })}</g>`);
  });
  // the frame: glides between items, rests on each
  const at = (s) => `transform:translate(${s.x}px,${s.y}px)`;
  const stops = spots.map((s, i) => `${r1(i / n * 100)}%,${r1((i + HOLD) / n * 100)}%{${at(s)}}`).join('');
  css.push(`.frame{${at(spots[0])};animation:frame ${total}s cubic-bezier(.6,0,.2,1) infinite}@keyframes frame{${stops}100%{${at(spots[0])}}}`);
  const f = 62 * k, c = 17 * k;
  const corner = (sx, sy) => `M${r1(sx * f)} ${r1(sy * (f - c))}V${r1(sy * f)}H${r1(sx * (f - c))}`;
  out.push(`<g class="frame"><path class="n s-k" stroke-width="5" d="${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => corner(a, b)).join('')}"/></g>`);
  return { css: css.join('\n'), svg: out.join('\n') };
}

const find = (P) => P.projects.find((p) => p.id === 'produce');
export const alt = (P) => { const p = find(P); return `${p.title}. ${p.desc} Built with ${p.tech.join(', ')}. The panel shows five of its classes being recognised: ${ORDER.join(', ')}.`; };

const arrow = (x, y, cls) => `<path class="n ${cls} j" stroke-width="3" d="M${r1(x)} ${y}h20m-7-7l7 7l-7 7"/>`;

export function produce(P, mode) {
  const p = find(P), W = 846, H = 300;
  const area = [[0, 0], [548, 0], [600, H], [0, H]];
  const s = shelf([0, 1, 2, 3, 4].map((i) => ({ x: 74 + i * 105, y: 112 })), 0.9, 15.5);
  const lines = wrap(p.desc, 192, 15.5), title = p.title.split(' ');
  const body = `<polygon class="f-spot" points="${pts(area)}"/><g clip-path="url(#shelf)">
${tone(0, 200, 610, H, (x, y) => (y - 222) / 125, { pitch: 9, max: 0.42, cls: 's-k' })}</g>
<path class="s-ink" stroke-width="3" d="M548 0L600 ${H}"/>
${s.svg}
${paragraph(620, 64, title, 32, { size: 27, font: 'display' })}
${paragraph(621, 126, lines, 21.5, { size: 15.5 })}
${text(621, H - 28, 'See the code', { size: 15, font: 'bold' })}${arrow(621 + textW('See the code', 15, 'bold') + 10, H - 33, 's-ink')}`;
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: s.css, defs: `<clipPath id="shelf"><polygon points="${pts(area)}"/></clipPath>${sketchDefs}`, body });
}

export function produceNarrow(P, mode) {
  const p = find(P), W = 360, cut = 392;
  const area = [[0, 0], [W, 0], [W, cut + 4], [0, cut - 22]];
  const s = shelf([[64, 74], [180, 74], [296, 74], [122, 238], [238, 238]].map(([x, y]) => ({ x, y })), 0.8, 15);
  const lines = wrap(p.desc, W - 48, 16);
  const H = cut + 82 + lines.length * 23 + 44;
  const body = `<polygon class="f-spot" points="${pts(area)}"/><g clip-path="url(#shelf)">
${tone(0, 300, W, cut + 6, (x, y) => (y - 340) / 80, { pitch: 8, max: 0.42, cls: 's-k' })}</g>
<path class="s-ink" stroke-width="3" d="M0 ${cut - 22}L${W} ${cut + 4}"/>
${s.svg}
${text(22, cut + 48, p.title, { size: 27, font: 'display' })}
${paragraph(24, cut + 82, lines, 23, { size: 16 })}
${text(24, H - 26, 'See the code', { size: 16, font: 'bold' })}${arrow(24 + textW('See the code', 16, 'bold') + 10, H - 31, 's-ink')}`;
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: s.css, defs: `<clipPath id="shelf"><polygon points="${pts(area)}"/></clipPath>${sketchDefs}`, body });
}
