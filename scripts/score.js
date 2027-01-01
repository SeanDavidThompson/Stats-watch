#!/usr/bin/env node
// Scores the Character Stats dashboard and prints the one-line stats.txt for the Stats Watch face.
//
// It runs the dashboard's own loaders and calcs (copied from the page, unchanged), so the watch
// shows exactly what the dashboard shows.
//
// Usage:
//   TZ=America/Los_Angeles node scripts/score.js --page index.html.json --answers DIR [--today YYYY-MM-DD]
//
// --page     the dashboard's files/index.html document as JSON ({"text": ...}) or the raw HTML
// --answers  a folder holding one answer per dataset, as the connector returned it:
//              activities.json   Strava list_activities
//              daily.json        athletedata get_daily_metrics (an array of pages if it paged)
//              food.json         athletedata food_log_get (an array of pages if it paged)
//              targets.json      athletedata nutrition_targets_get
//            A missing file, or one holding setup text instead of data, leaves that dataset empty.
// --today    pretend today is this date (for testing)
//
// Prints JSON {line, scores, stats, wellness, level, skipped} to stdout. line is the whole
// stats.txt: the scores line, the calorie targets line, then the plan.txt lines.

const fs = require('fs');
const path = require('path');

const arg = (name) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : null; };
const pageArg = arg('page'), answersDir = arg('answers'), todayArg = arg('today');
if (!pageArg || !answersDir) { console.error('usage: score.js --page FILE --answers DIR [--today YYYY-MM-DD]'); process.exit(2); }

if (todayArg) {
  const [y, m, d] = todayArg.split('-').map(Number);
  const Real = Date;
  global.Date = class extends Real { constructor(...a) { if (a.length === 0) super(y, m - 1, d, 12, 0); else super(...a); } static now() { return new Real(y, m - 1, d, 12, 0).getTime(); } };
}

let html = fs.readFileSync(pageArg, 'utf8');
try { const doc = JSON.parse(html); html = doc.text || (doc.data && doc.data.text) || html; } catch (e) { /* raw HTML */ }
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) { console.error('No inline <script> found in the page.'); process.exit(1); }

const loaders = {}, calcs = {};
const params = {};
global.dash = {
  loader: (id, o) => { loaders[id] = o; },
  calc: (id, o) => { calcs[id] = o; },
  draw: () => {}, onData: () => {}, colors: ['#000'],
  params: () => params, setParams: (p) => Object.assign(params, p), resetParams: () => {},
  data: () => ({status: 'loading', data: []}), refresh: () => {}, setLink: () => {}
};
global.document = {querySelectorAll: () => []};
global.window = {matchMedia: () => ({matches: false})};
global.d3 = new Proxy({}, {get: () => () => {}});
for (const s of scripts) (0, eval)(s);

const readAnswer = (name) => {
  const f = path.join(answersDir, name + '.json');
  if (!fs.existsSync(f)) return null;
  const txt = fs.readFileSync(f, 'utf8');
  try { return JSON.parse(txt); } catch (e) { return txt; }
};

(async () => {
  const skipped = [];
  const rows = {};
  for (const id of Object.keys(loaders)) {
    let pages = readAnswer(id);
    if (pages == null) { rows[id] = []; skipped.push(id + ': no answer'); continue; }
    if (!Array.isArray(pages)) pages = [pages];
    let i = 1;
    const call = async () => pages[i++] || {rows: [], daily_totals: []};
    const args = id === 'food' ? {start_date: params.food_start} : {};
    try {
      const out = await loaders[id].fn({answer: pages[0], items: pages, call, args, read: {}});
      rows[id] = Array.isArray(out) ? out : (out.rows || out.data || []);
    } catch (e) {
      rows[id] = [];
      skipped.push(id + ': ' + String(e.message || e).slice(0, 160));
    }
  }
  const run = (id) => {
    const c = calcs[id];
    const inputs = c.inputs.map((n) => (n in rows ? rows[n] : run(n)));
    rows[id] = c.fn(...inputs);
    return rows[id];
  };
  const stats = run('stats'), wellness = run('wellness'), level = run('level')[0];

  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const v = (x) => (x == null ? '-' : String(Math.round(x)));
  const line = ['1', iso(new Date()), v(level.level), v(level.change)]
    .concat(stats.concat(wellness).map((r) => r.stat + ':' + v(r.score) + ':' + v(r.prior)))
    .join('|');
  // The training plan (plan.txt, next to this folder) rides along under the scores,
  // so the watch can show today's workout and the next race countdown on its own.
  let plan = '';
  try {
    plan = require('fs').readFileSync(require('path').join(__dirname, '..', 'plan.txt'), 'utf8').trim();
  } catch (e) {
    skipped.push('plan: ' + String(e.message || e).slice(0, 160));
  }
  // The day's calorie targets (training day | rest day), so the watch can show the
  // goal for whatever the plan has scheduled today.
  const tg = (rows.targets || [])[0];
  const kline = tg && tg.kcal != null
    ? 'K|' + Math.round(tg.kcal) + '|' + Math.round(tg.rest_kcal != null ? tg.rest_kcal : tg.kcal)
    : null;
  const out = [line, kline, plan].filter(Boolean).join('\n');
  console.log(JSON.stringify({line: out, scores: line, stats, wellness, level, skipped}, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
