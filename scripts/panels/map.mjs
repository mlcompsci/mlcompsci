// Course map: my degree as a monochrome railway map. Lines are told apart by the
// line symbols printed railway maps use, so nothing depends on colour.
import { caption, panel, r1, text, textW } from '../lib/ink.mjs';

// d is drawn once per layer. solid: main line, hollow: double line,
// rail: black and white blocks, ticks: thin line with cross ties.
const STYLES = {
  solid: (d) => `<path class="n s-ink" stroke-width="13" d="${d}"/>`,
  hollow: (d) => `<path class="n s-ink" stroke-width="13" d="${d}"/><path class="n s-paper" stroke-width="6" d="${d}"/>`,
  rail: (d) => `<path class="n s-ink" stroke-width="13" d="${d}"/><path class="n s-paper" stroke-width="7.5" stroke-dasharray="13 13" d="${d}"/>`,
  ticks: (d) => `<path class="n s-ink" stroke-width="15" stroke-dasharray="3 10" d="${d}"/><path class="n s-ink" stroke-width="4" d="${d}"/>`,
};

function load(P) {
  const { terms, tracks, courses } = P;
  const by = {};
  for (const c of courses) {
    const col = terms.indexOf(c.term), lane = tracks.findIndex((t) => t.id === c.track);
    if (col < 0) throw new Error(`${c.code}: term "${c.term}" is not listed in "terms"`);
    if (lane < 0) throw new Error(`${c.code}: track "${c.track}" is not listed in "tracks"`);
    by[c.code] = { ...c, col, lane };
  }
  for (const c of courses) for (const to of c.leads_to || []) if (!by[to]) throw new Error(`${c.code}: leads_to "${to}" is not a listed course`);
  return by;
}

// "now" while the term is running, "latest" once it is over, so the map never goes stale.
export function termState(term, today) {
  const [season, year] = term.split(' ');
  const end = { Winter: '04-30', Summer: '08-31', Fall: '12-31' }[season];
  if (!end) throw new Error(`Unknown season in term "${term}"`);
  return today <= `${year}-${end}` ? 'now' : 'latest';
}

const stop = (x, y, r = 11) => `<circle class="f-paper s-ink" stroke-width="5" cx="${x}" cy="${y}" r="${r}"/>`;

// A two-car train, drawn pointing along +x.
const TRAIN = `<g class="train"><path class="f-ink" d="M-31-10H26Q36-10 36 0T26 10H-31Z"/><path class="f-spot" d="M-28-7H25Q33-7 33 0T25 7H-28Z"/><path class="f-k" d="M-23-3.500h9v7h-9zM-10-3.500h7v7h-7zM5-3.500h9v7h-9zM18-3.500h7q3 0 3 3.500t-3 3.500h-7z"/><path class="n s-k" stroke-width="2.6" d="M1-8V8"/></g>`;

// Ride the line, pausing at each station (fractions of the path's length).
function ride(d, stations, secs) {
  const stopFor = 7, n = stations.length, move = (100 - stopFor * n) / (stations.at(-1) - stations[0]);
  let t = 0, prev = stations[0], css = '';
  stations.forEach((s, i) => {
    t += (s - prev) * move; prev = s;
    const extra = i === 0 ? ';opacity:0' : '';
    css += `${r1(t)}%{offset-distance:${r1(s * 100)}%${extra}}`;
    if (i === 0) css += `1%{opacity:1}`;
    t += stopFor;
    css += `${r1(Math.min(t, 98))}%{offset-distance:${r1(s * 100)}%;opacity:1}`;
  });
  return `.train{offset-path:path("${d}");offset-distance:${r1(stations.at(-1) * 100)}%;animation:ride ${secs}s linear infinite}@keyframes ride{${css}100%{offset-distance:${r1(stations.at(-1) * 100)}%;opacity:0}}`;
}

export const alt = (P) => `Course map, drawn as a railway map. ${P.tracks.map((t) => `${t.name}: ${P.courses.filter((c) => c.track === t.id).map((c) => `${c.code} ${c.name} (${c.term}), ${c.built}`).join('; then ')}`).join('. ')}.`;

const LIT_CSS = `.onspot .s-ink{stroke:#0b0b0d}.onspot .s-paper{stroke:#fff}.train .f-ink{fill:#0b0b0d}`;
const nextArrow = (x, y) => `<path class="n s-k j" stroke-width="3" d="M${r1(x)} ${y}h20m-7-7l7 7l-7 7"/>`;

// The route of the train: the branch that feeds the main line, then the main line.
function trainRoute(P, at, feeder, axis) {
  const ml = P.courses.filter((c) => c.track === P.tracks[0].id).map((c) => at[c.code]);
  const run = (p) => p[axis] - ml[0][axis], total = feeder.length + run(ml.at(-1));
  return { d: `${feeder.d}${axis === 'x' ? 'H' : 'V'}${ml.at(-1)[axis]}`, stations: [0, ...ml.map((p) => (feeder.length + run(p)) / total)] };
}

export function map(P, mode, D) {
  const W = 846, H = 452, by = load(P);
  const X = (col) => [58, 268, 458, 652][col];
  const Y = [142, 199, 256, 356];
  const at = Object.fromEntries(Object.values(by).map((c) => [c.code, { x: X(c.col), y: Y[c.lane] }]));
  const nowCol = P.terms.indexOf(P.current_term), cx = X(nowCol) - 30;
  const body = [`<rect class="f-spot" x="${cx}" y="0" width="${W - cx}" height="${H}"/>`, caption(0, 0, 'Course map', { size: 18, h: 40, padX: 20 }).svg];
  P.terms.forEach((t, i) => {
    const lit = i === nowCol;
    body.push(text(X(i) - 14, 86, t, { size: 15, font: 'bold', fill: lit ? 'k' : 'ink' }));
    if (lit) body.push(text(X(i) - 6 + textW(t, 15, 'bold'), 86, termState(t, D.fetched), { size: 15, fill: 'k' }));
  });

  // --- branches between lines, then the lines themselves
  const forks = Object.values(by).flatMap((c) => (c.leads_to || []).filter((to) => by[to].track !== c.track).map((to) => {
    const a = at[c.code], b = at[to], dy = b.y - a.y, bend = b.x - 24 - Math.abs(dy);
    return { from: c, to, bend, y: a.y, d: `M${a.x} ${a.y}H${bend}L${b.x - 24} ${b.y}H${b.x}`, length: bend - a.x + Math.abs(dy) * Math.SQRT2 + 24 };
  }));
  forks.forEach((f) => body.push(STYLES[P.tracks[f.from.lane].line](f.d)));
  forks.forEach((f) => body.push(`<circle class="f-ink" cx="${f.bend}" cy="${f.y}" r="7.5"/>`));
  const lines = P.tracks.map((tr) => {
    const cs = P.courses.filter((c) => c.track === tr.id).map((c) => by[c.code]), last = cs.at(-1);
    return { tr, first: at[cs[0].code], end: last.col === nowCol ? W : at[last.code].x, onward: last.col === nowCol };
  });
  const draw = (l) => STYLES[l.tr.line](`M${l.first.x} ${l.first.y}H${l.end}`);
  body.push(...lines.filter((l) => l.end > l.first.x).map(draw));
  // On the lit column everything is black in both themes, so repaint the part that crosses it.
  body.push(`<g class="onspot" clip-path="url(#lit)">${lines.filter((l) => l.onward).map(draw).join('')}</g>`);
  lines.forEach((l) => body.push(text(l.first.x + 20, l.first.y - 15, l.tr.name, { size: 14, font: 'bold' })));

  for (const c of Object.values(by)) {
    const { x, y } = at[c.code], lit = c.col === nowCol, fill = lit ? 'k' : 'ink';
    body.push(lit ? `<circle class="f-w s-k" stroke-width="5" cx="${x}" cy="${y}" r="11"/>` : stop(x, y),
      text(x - 14, y + 36, c.code, { size: 17, font: 'display', fill }), text(x - 14, y + 54, c.name, { size: 13.5, font: 'bold', fill }), text(x - 14, y + 71, c.built, { size: 13.5, fill: lit ? 'k' : 'soft' }));
  }
  const more = 'To be continued';
  body.push(text(X(nowCol) - 14, Y[3] + 71, more, { size: 14, font: 'display', fill: 'k' }), nextArrow(X(nowCol) - 4 + textW(more, 14, 'display'), Y[3] + 66), TRAIN);

  const feeder = forks.find((f) => by[f.to].lane === 0), route = trainRoute(P, at, feeder, 'x');
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: `${LIT_CSS}\n${ride(route.d, route.stations, 13)}`,
    defs: `<clipPath id="lit"><rect x="${cx}" y="0" width="${W - cx}" height="${H}"/></clipPath>`, body: body.join('\n') });
}

// Phone version: the same map stood upright, one station per row, time running down.
export function mapNarrow(P, mode, D) {
  const W = 360, by = load(P), X = [32, 58, 84, 114], TX = 144, ROW = 66, HEAD = 33, GAP = 15;
  const body = [], at = {}, heads = [];
  let y = 122;
  P.terms.forEach((t, i) => {
    heads.push({ t, y, lit: t === P.current_term });
    y += HEAD;
    Object.values(by).filter((c) => c.col === i).sort((a, b) => a.lane - b.lane).forEach((c) => { at[c.code] = { x: X[c.lane], y }; y += ROW; });
    y += GAP;
  });
  const H = y + 14, litY = heads.find((h) => h.lit).y - 27, nowCol = P.terms.indexOf(P.current_term);
  body.push(`<rect class="f-spot" x="0" y="${litY}" width="${W}" height="${H - litY}"/>`, caption(0, 0, 'Course map', { size: 17, h: 38, padX: 18 }).svg);
  P.tracks.forEach((tr, i) => {
    const kx = 20 + (i % 2) * 160, ky = 60 + Math.floor(i / 2) * 22;
    body.push(`<g transform="translate(${kx} ${ky}) scale(.72)">${STYLES[tr.line]('M0 0H52')}</g>`, text(kx + 47, ky + 5, tr.name, { size: 14, font: 'bold' }));
  });

  const forks = Object.values(by).flatMap((c) => {
    const tos = (c.leads_to || []).filter((to) => by[to].track !== c.track);
    const bend = Math.min(...tos.map((to) => at[to].y)) - 62;
    return tos.map((to) => {
      const a = at[c.code], b = at[to], dx = Math.abs(b.x - a.x);
      return { from: c, to, bend, x: a.x, d: `M${a.x} ${a.y}V${bend}L${b.x} ${bend + dx}V${b.y}`, length: bend - a.y + dx * Math.SQRT2 + b.y - bend - dx };
    });
  });
  forks.forEach((f) => body.push(STYLES[P.tracks[f.from.lane].line](f.d)));
  forks.forEach((f) => body.push(`<circle class="f-ink" cx="${f.x}" cy="${f.bend}" r="7.5"/>`));
  const lines = P.tracks.map((tr) => {
    const cs = P.courses.filter((c) => c.track === tr.id).map((c) => by[c.code]), last = cs.at(-1);
    return { tr, first: at[cs[0].code], end: last.col === nowCol ? H : at[last.code].y, onward: last.col === nowCol };
  });
  const draw = (l) => STYLES[l.tr.line](`M${l.first.x} ${l.first.y}V${l.end}`);
  body.push(...lines.filter((l) => l.end > l.first.y).map(draw), `<g class="onspot" clip-path="url(#lit)">${lines.filter((l) => l.onward).map(draw).join('')}</g>`);
  heads.forEach((h) => {
    body.push(text(TX, h.y, h.t, { size: 15, font: 'bold', fill: h.lit ? 'k' : 'soft' }));
    if (h.lit) body.push(text(TX + textW(h.t, 15, 'bold') + 7, h.y, termState(h.t, D.fetched), { size: 15, fill: 'k' }));
  });
  for (const c of Object.values(by)) {
    const p = at[c.code], lit = c.col === nowCol, fill = lit ? 'k' : 'ink';
    body.push(lit ? `<circle class="f-w s-k" stroke-width="4.5" cx="${p.x}" cy="${p.y}" r="10"/>` : stop(p.x, p.y, 10),
      text(TX, p.y + 1, c.code, { size: 17, font: 'display', fill }), text(TX, p.y + 19, c.name, { size: 14, font: 'bold', fill }), text(TX, p.y + 36, c.built, { size: 14, fill: lit ? 'k' : 'soft' }));
  }
  body.push(text(TX, H - 26, 'To be continued', { size: 14, font: 'display', fill: 'k' }), TRAIN);
  const feeder = forks.find((f) => by[f.to].lane === 0), route = trainRoute(P, at, feeder, 'y');
  return panel({ w: W, h: H, mode, title: alt(P), fonts: ['display', 'bold', 'body'], css: `${LIT_CSS}\n${ride(route.d, route.stations, 13)}`,
    defs: `<clipPath id="lit"><rect x="0" y="${litY}" width="${W}" height="${H - litY}"/></clipPath>`, body: body.join('\n') });
}
