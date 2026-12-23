// Skyline: a year of contributions as a city at night. One building per day, weeks
// run left to right, and height is proportional to the day's count.
import { caption, panel, pts, r1, rng, text, textW, tone } from '../lib/ink.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayName = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

function read(D) {
  const start = new Date(`${D.start}T00:00:00Z`);
  const days = D.counts.map((count, i) => {
    const date = new Date(start.getTime() + i * 864e5);
    return { date, count, week: Math.floor((i + start.getUTCDay()) / 7), row: 6 - date.getUTCDay() };
  });
  const best = days.reduce((a, b) => (b.count > a.count ? b : a));
  let run = 0, longest = 0;
  for (const d of days) { run = d.count ? run + 1 : 0; longest = Math.max(longest, run); }
  return { days, best, longest, total: days.reduce((n, d) => n + d.count, 0), active: days.filter((d) => d.count).length };
}

// Oblique city. Returns the svg plus where the best day's roof is.
function city({ days, best }, { x0, y0, pitch, tw, row, dep, maxH, fromWeek = 0, seed = 4 }) {
  const rand = rng(seed), shown = days.filter((d) => d.week >= fromWeek);
  const H = (c) => (c ? Math.max(2.5, (c / Math.max(1, best.count)) * maxH) : 0);
  const base = (d) => [x0 + (d.week - fromWeek) * pitch + d.row * row, y0 - d.row * row];
  const roof = (x, y) => [[x, y], [x + tw, y], [x + tw + dep, y - dep], [x + dep, y - dep]];
  let ground = '', out = '';
  // Back row first, so nearer buildings cover farther ones.
  for (const d of [...shown].sort((a, b) => b.row - a.row || a.week - b.week)) {
    const [x, y] = base(d), h = H(d.count);
    if (!h) { ground += `M${r1(x)} ${r1(y)}h${tw}l${dep}-${dep}h-${tw}z`; continue; }
    const top = y - h, star = d === best;
    // Lit windows on the front, dark face to the side, bright roof.
    let win = '';
    const cols = Math.max(2, Math.floor((tw - 2) / 3.6)), gapX = tw / cols;
    for (let wy = top + 4.5; wy < y - 2.5; wy += 5) for (let c = 0; c < cols; c++) if (rand() < 0.72) win += `M${r1(x + gapX * (c + 0.5) - 1)} ${r1(wy)}h2v2.4h-2z`;
    out += `<path class="${star ? 'f-w' : 'f-sky'} s-w" d="M${r1(x)} ${r1(y)}V${r1(top)}h${tw}V${r1(y)}z"/><path class="side s-w" d="M${r1(x + tw)} ${r1(y)}l${dep}-${dep}V${r1(top - dep)}l-${dep} ${dep}z"/><polygon class="${star ? 'f-spot' : 'f-w'} s-w" points="${pts(roof(x, top))}"/>${win ? `<path class="${star ? 'f-k' : 'f-spot'}" d="${win}"/>` : ''}`;
  }
  const [bx, by] = base(best);
  return { svg: `<path class="lot" d="${ground}"/><g class="b" stroke-width="1">${out}</g>`, peak: { x: bx + (tw + dep) / 2, y: by - H(best.count) - dep }, base, shown };
}

const months = (c, y, size, year = true) => c.shown.filter((d) => d.date.getUTCDate() === 1).map((d) => {
  const [x] = c.base({ ...d, row: 0 }), m = d.date.getUTCMonth();
  return text(x, y, m || !year ? MONTHS[m] : `Jan ’${String(d.date.getUTCFullYear()).slice(2)}`, { size, fill: 'w', cls: m ? 'dim' : '' });
}).join('');

const CSS = `.side{fill:#666a73}.lot{fill:#fff;fill-opacity:.09}.dim{fill-opacity:.72}
.star{animation:twinkle 4s ease-in-out infinite}@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.25}}`;

function stars(W, yMax, n, avoid) {
  const rand = rng(21);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r1(rand() * W), y = r1(46 + rand() * yMax), r = r1(0.7 + rand() * 1.1), t = rand();
    if (avoid(x, y)) continue;
    out += `<circle class="f-w${t < 0.4 ? ' star' : ''}"${t < 0.4 ? ` style="animation-delay:-${r1(t * 10)}s"` : ''} cx="${x}" cy="${y}" r="${r}"/>`;
  }
  return out;
}

// A full moon hangs behind the best day of the year.
const moon = (x, y, r, pitch) => `<circle class="f-spot" cx="${r1(x)}" cy="${r1(y)}" r="${r}"/><g clip-path="url(#moon)">${tone(x - r, y - r, x + r, y + r, (a, b) => Math.hypot(a - x + r * 0.42, b - y + r * 0.42) / r - 0.72, { pitch, max: 0.42, cls: 's-k' })}</g>`;

export const alt = (P, D) => { const s = read(D); return `One year as a city skyline, one building per day: ${num(s.total)} contributions, ${s.active} active days, longest streak ${s.longest} days${s.best.count ? `, best day ${s.best.count} on ${dayName(s.best.date)}` : ''}.`; };

export function skyline(P, mode, D) {
  const W = 846, H = 412, Y0 = 366, s = read(D), TEXT_W = 330, TEXT_BOTTOM = 224;
  const weeks = s.days.at(-1).week + 1, pitch = r1((W - 40 - 26 - 6 * 6.4 - 5) / weeks);
  const plan = { x0: 26, y0: Y0, pitch, tw: r1(pitch - 3), row: 6.4, dep: 5, maxH: 218 };

  // The headline goes over whichever end of the city is lower, and the whole city is
  // scaled down if even that end would reach it. The peak moves a week left every week.
  const tallest = (from, to) => Math.max(0, ...s.days.filter((d) => { const x = plan.x0 + d.week * pitch; return x >= from && x <= to; }).map((d) => d.count)) / Math.max(1, s.best.count);
  const left = tallest(0, TEXT_W), right = tallest(W - TEXT_W - 60, W), flip = right < left;
  const room = Y0 - 6 * plan.row - plan.dep - TEXT_BOTTOM;
  plan.maxH = Math.min(plan.maxH, room / Math.max(0.01, Math.min(left, right)));

  const c = city(s, plan), tx = flip ? W - TEXT_W : 32;
  const r = 74, mx = Math.max(r + 26, Math.min(W - r - 26, c.peak.x + 6)), my = Math.max(r + 58, Math.min(Y0 - r, c.peak.y + 44));
  const side = mx - r - 130 > (flip ? 0 : TEXT_W) ? -1 : 1, lx = mx + side * (r + 14), anchor = side < 0 ? 'end' : 'start';
  const facts = [[String(s.active), 'active days'], [String(s.longest), 'days in a row, the longest streak']];
  const clear = (x, y) => (x > tx - 20 && x < tx + TEXT_W && y < TEXT_BOTTOM + 16) || Math.hypot(x - mx, y - my) < r + 14 || (Math.abs(x - lx - side * 45) < 65 && Math.abs(y - my + 8) < 36);
  const body = `<rect class="f-sky" width="${W}" height="${H}"/>
${stars(W, 190, 100, clear)}
${moon(mx, my, r, 7)}
${c.svg}
${caption(0, 0, 'A year of contributions', { size: 18, h: 40, padX: 20, bg: 'w', fg: 'k' }).svg}
${text(tx, 114, num(s.total), { size: 62, font: 'display', fill: 'w' })}
${text(tx + 4, 141, 'one building per day, height to scale', { size: 14.5, fill: 'w', cls: 'dim' })}
${facts.map(([n, l], i) => text(tx + 4, 181 + i * 29, n, { size: 21, font: 'display', fill: 'spot' }) + text(tx + 13 + textW(n, 21, 'display'), 181 + i * 29, l, { size: 15, font: 'bold', fill: 'w' })).join('')}
${!s.best.count ? '' : text(lx, my - 8, String(s.best.count), { size: 26, font: 'display', fill: 'w', anchor }) + text(lx, my + 12, `on ${dayName(s.best.date)}`, { size: 14.5, font: 'bold', fill: 'w', anchor })}
${months(c, Y0 + 24, 13.5)}`;
  return panel({ w: W, h: H, mode, title: alt(P, D), fonts: ['display', 'bold', 'body'], css: CSS, defs: `<clipPath id="moon"><circle cx="${r1(mx)}" cy="${r1(my)}" r="${r}"/></clipPath>`, body });
}

// Phone version: the last 26 weeks, so each building stays wide enough to see.
export function skylineNarrow(P, mode, D) {
  const W = 360, H = 492, s = read(D), last = s.days.at(-1).week, fromWeek = Math.max(0, last - 25);
  const best = s.days.filter((d) => d.week >= fromWeek).reduce((a, b) => (b.count > a.count ? b : a));
  const c = city({ ...s, best }, { x0: 18, y0: 430, pitch: 10.7, tw: 8.2, row: 5, dep: 4, maxH: 190, fromWeek });
  const r = 50, mx = Math.max(r + 22, Math.min(W - r - 22, c.peak.x + 4)), my = Math.min(380, c.peak.y + 30);
  const body = `<rect class="f-sky" width="${W}" height="${H}"/>
${stars(W, 330, 90, (x, y) => y < 212 || Math.hypot(x - mx, y - my) < r + 12)}
${moon(mx, my, r, 6)}
${c.svg}
${caption(0, 0, 'A year of contributions', { size: 17, h: 38, padX: 18, bg: 'w', fg: 'k' }).svg}
${text(20, 98, num(s.total), { size: 48, font: 'display', fill: 'w' })}
${[[String(s.active), 'active days'], [String(s.longest), 'days in a row, the longest streak'], ...(s.best.count ? [[String(s.best.count), `on ${dayName(s.best.date)}, the best day`]] : [])].map(([n, l], i) => text(22, 130 + i * 25, n, { size: 18, font: 'display', fill: 'spot' }) + text(22 + textW(n, 18, 'display') + 8, 130 + i * 25, l, { size: 14.5, font: 'bold', fill: 'w' })).join('')}
${months(c, 451, 14, false)}
${text(20, 474, 'The last six months, one building per day', { size: 14, fill: 'w', cls: 'dim' })}`;
  return panel({ w: W, h: H, mode, title: alt(P, D), fonts: ['display', 'bold', 'body'], css: CSS, defs: `<clipPath id="moon"><circle cx="${r1(mx)}" cy="${r1(my)}" r="${r}"/></clipPath>`, body });
}
