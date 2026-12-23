#!/usr/bin/env node
// Draws every panel in assets/ from data/ and points README.md at them.
// Usage: node scripts/build.mjs   (no dependencies, Node 18+)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cover from './panels/cover.mjs';
import * as cortexc from './panels/cortexc.mjs';
import * as produce from './panels/produce.mjs';
import * as map from './panels/map.mjs';
import * as skyline from './panels/skyline.mjs';
import * as stack from './panels/stack.mjs';
import { esc } from './lib/ink.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => JSON.parse(readFileSync(join(ROOT, ...p), 'utf8'));
const P = read('data', 'profile.json');
const D = read('data', 'contributions.json');
const PANELS = { cover, cortexc, produce, map, skyline, stack };

// Phones, and the tablet widths where GitHub's sidebar leaves the README just as narrow.
const NARROW = '(max-width: 640px), (min-width: 768px) and (max-width: 940px)';

// GitHub caches README images by URL, so each file name carries a hash of its content.
// It also caches the rendered profile page, which goes on asking for the previous files
// for a while. Replaced files are therefore kept for a few days, listed in retired.json
// with the date they were replaced; deleting them at once shows visitors broken images.
const ASSETS = join(ROOT, 'assets'), RETIRED = join(ASSETS, 'retired.json'), KEEP_DAYS = 2;
mkdirSync(ASSETS, { recursive: true });
const current = new Set();
function write(name, svg) {
  const file = `${name}.${createHash('sha1').update(svg).digest('hex').slice(0, 8)}.svg`;
  writeFileSync(join(ASSETS, file), svg);
  current.add(file);
  console.log(`✓ assets/${file} (${Math.round(svg.length / 1024)} KB)`);
  return `assets/${file}`;
}

function markup(id, panel) {
  // The narrow drawing themes itself. It can't be split into light and dark sources:
  // for readers with a fixed GitHub theme, GitHub replaces the whole media attribute of
  // any source that mentions prefers-color-scheme, which would drop the width condition.
  const narrow = write(`${id}-narrow`, panel[`${id}Narrow`](P, 'auto', D));
  const light = write(`${id}-light`, panel[id](P, 'light', D));
  const dark = write(`${id}-dark`, panel[id](P, 'dark', D));
  const repo = P.projects.find((p) => p.id === id)?.repo;
  const picture = `<picture>
  <source media="${NARROW}" srcset="${narrow}">
  <source media="(prefers-color-scheme: dark)" srcset="${dark}">
  <source media="(prefers-color-scheme: light)" srcset="${light}">
  <img src="${light}" alt="${esc(panel.alt(P, D))}" width="100%">
</picture>`;
  return `<p>${repo ? `<a href="https://github.com/${repo}">${picture}</a>` : picture}</p>`;
}

const readmeFile = join(ROOT, 'README.md');
let readme = readFileSync(readmeFile, 'utf8');
for (const [id, panel] of Object.entries(PANELS)) {
  const slot = new RegExp(`(<!-- panel:${id} -->\\n)[\\s\\S]*?(\\n<!-- /panel -->)`);
  if (!slot.test(readme)) throw new Error(`README.md has no <!-- panel:${id} --> slot`);
  const html = markup(id, panel);
  readme = readme.replace(slot, (_, open, close) => open + html + close);
}
writeFileSync(readmeFile, readme);

const before = existsSync(RETIRED) ? JSON.parse(readFileSync(RETIRED, 'utf8')) : {};
const retired = {};
for (const file of readdirSync(ASSETS).sort()) {
  if (!file.endsWith('.svg') || current.has(file)) continue;
  const since = before[file] ?? D.fetched;
  if ((Date.parse(D.fetched) - Date.parse(since)) / 864e5 > KEEP_DAYS) rmSync(join(ASSETS, file));
  else retired[file] = since;
}
writeFileSync(RETIRED, `${JSON.stringify(retired, null, 2)}\n`);
console.log(`✓ README.md (${current.size} images, ${Object.keys(retired).length} retired ones kept)`);
