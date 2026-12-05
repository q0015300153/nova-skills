#!/usr/bin/env node
/* nova-templar verify: syntax-check every script (default, no browser). A headless ?qa run is opt-in (--run-browser) and needs the user's explicit OK.
 *
 *   node verify.mjs <site-dir>                      syntax check only (safe default; no browser is started)
 *   node verify.mjs <site-dir> --run-browser [--lang de] [--browser <path>] [--budget 120000]
 *
 * 1. Syntax-checks every .js file (node --check).
 * 2. Only with --run-browser (needs the user's explicit OK, see SKILL.md "Safe on managed machines"): opens <site-dir>/index.html?qa with a headless Chromium (file://, no server) and waits for the run to finish.
 * 3. Prints JSON: { status, syntax: {checked, errors[]}, qa: { findings, rows[] } }. Exit code 1 if anything is wrong.
 * No dependencies; Node 18+. Uses an already installed Chrome / Edge / Chromium; installs nothing. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const dir = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
const out = (o, code) => { console.log(JSON.stringify(o, null, 2)); process.exit(code); };
if (!dir || !existsSync(join(dir, 'index.html'))) out({ status: 'error', error: 'usage: verify.mjs <site-dir> (the folder with index.html)' }, 1);

function jsFiles(d, acc = []) {
  for (const f of readdirSync(d)) {
    if (f === 'node_modules' || f === '.git') continue;
    const p = join(d, f); statSync(p).isDirectory() ? jsFiles(p, acc) : /\.js$/.test(f) && acc.push(p);
  }
  return acc;
}
const errors = [];
const files = jsFiles(dir);
// Unfilled scaffold placeholders ({{TITLE}}, {{LANGS_JSON}} …) are expected in templates/starter and are not
// syntax errors. Report them as their own finding instead of a misleading "syntax" error.
const placeholders = [];
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const found = [...new Set(src.match(/\{\{[A-Z_]+\}\}/g) || [])];
  if (found.length) { placeholders.push({ file: f.slice(dir.length + 1), placeholders: found }); continue; }
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) errors.push({ file: f.slice(dir.length + 1), error: (r.stderr || '').split('\n').filter(Boolean).slice(0, 4).join(' | ') });
}
if (placeholders.length) {
  out({ status: 'unfilled-template', syntax: { checked: files.length, errors }, placeholders,
    error: 'This folder still has scaffold placeholders. Create a site with scaffold.mjs first; do not verify the raw templates/starter.' }, 1);
}

// SAFETY: starting a hidden (headless) browser from a script looks like malware to corporate EDR tools
// (e.g. SentinelOne flags it as a "suspicious running process"). So the browser step is OFF by default and
// runs only when the user has explicitly agreed and passes --run-browser. Never loop or retry it.
if (!process.argv.includes('--run-browser')) {
  const url0 = pathToFileURL(join(dir, 'index.html')).href + '?qa';
  out({
    status: errors.length ? 'findings' : 'syntax-ok',
    syntax: { checked: files.length, errors },
    qa: 'not run (no hidden browser started). Open this in a normal browser window and read the result panel: ' + url0,
    note: 'Pass --run-browser only after the user explicitly allows a headless browser on this machine.',
  }, errors.length ? 1 : 0);
}

const candidates = [
  arg('browser', ''),
  process.env.CHROME_PATH || '',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) out({ status: 'error', syntax: { checked: files.length, errors }, error: 'no Chrome/Edge/Chromium found; pass --browser <path>' }, 1);

const lang = arg('lang', '');
const url = pathToFileURL(join(dir, 'index.html')).href + '?qa' + (lang ? '=' + lang : '');
const profile = mkdtempSync(join(tmpdir(), 'nova-templar-'));
const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + profile, '--virtual-time-budget=' + arg('budget', '120000'), '--dump-dom', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 240000 });
try { rmSync(profile, { recursive: true, force: true }); } catch { /* temp folder; the OS cleans it */ }

const m = /<script type="application\/json" id="qa-json">([\s\S]*?)<\/script>/.exec(r.stdout || '');
if (!m) out({ status: 'error', syntax: { checked: files.length, errors }, error: 'the ?qa run did not finish (no result in the page). A script error stops it: open index.html?qa in a browser and read the console.', browser }, 1);
const qa = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
const ok = !errors.length && qa.findings === 0;
out({ status: ok ? 'ok' : 'findings', browser, syntax: { checked: files.length, errors }, qa }, ok ? 0 : 1);
