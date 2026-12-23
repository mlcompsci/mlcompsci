#!/usr/bin/env node
// Snapshots the last year of the contribution calendar into data/contributions.json,
// which scripts/panels/skyline.mjs draws as a city.
// Usage: node scripts/fetch-contributions.mjs   (no dependencies, Node 18+)
// Private contributions are counted only because the profile setting
// "Include private contributions on my profile" is on.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { handle } = JSON.parse(readFileSync(join(ROOT, 'data', 'profile.json'), 'utf8'));
const DAY = 864e5;

// The graph visitors see right below the README. It is the first choice because the API
// reports slightly lower counts for some days, and the two totals sit on the same page.
async function fromProfile() {
  const res = await fetch(`https://github.com/users/${handle}/contributions`, { headers: { 'User-Agent': handle } });
  if (!res.ok) throw new Error(`profile graph: HTTP ${res.status}`);
  const html = await res.text();
  const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
  const dates = new Map([...html.matchAll(/<td\b[^>]*\bdata-date="[^>]*>/g)].map(([tag]) => [attr(tag, 'id'), attr(tag, 'data-date')]));
  const days = [...html.matchAll(/(<tool-tip\b[^>]*>)\s*(No|[\d,]+) contribution/g)]
    .map(([, tag, n]) => ({ date: dates.get(attr(tag, 'for')), count: n === 'No' ? 0 : Number(n.replace(/,/g, '')) }))
    .filter((d) => d.date).sort((a, b) => a.date.localeCompare(b.date));
  // This is page markup, not an API, so only trust it when it adds up.
  const heading = Number(html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1].replace(/,/g, ''));
  const total = days.reduce((n, d) => n + d.count, 0);
  const gapless = days.every((d, i) => !i || Date.parse(d.date) - Date.parse(days[i - 1].date) === DAY);
  if (days.length < 360 || !gapless || total !== heading) throw new Error(`profile graph: read ${days.length} days and ${total} contributions, heading says ${heading}`);
  return days;
}

async function fromApi() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const query = `query($login: String!) {
    user(login: $login) { contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } } }
  }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': handle },
    body: JSON.stringify({ query, variables: { login: handle } }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
  return json.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));
}

let source = 'profile graph';
const days = await fromProfile().catch((err) => {
  console.warn(`! ${err.message}; using the API instead`);
  source = 'API';
  return fromApi();
});
const total = days.reduce((n, d) => n + d.count, 0);

// One line per field keeps the daily diff to a couple of lines.
writeFileSync(join(ROOT, 'data', 'contributions.json'), `{
  "login": ${JSON.stringify(handle)},
  "fetched": ${JSON.stringify(new Date().toISOString().slice(0, 10))},
  "total": ${total},
  "start": ${JSON.stringify(days[0].date)},
  "counts": [${days.map((d) => d.count).join(',')}]
}
`);
console.log(`✓ data/contributions.json from the ${source}: ${total} contributions, ${days[0].date} → ${days.at(-1).date}`);
