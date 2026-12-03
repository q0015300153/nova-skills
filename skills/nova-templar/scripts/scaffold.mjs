#!/usr/bin/env node
/* nova-templar scaffold: copy the starter site into a new folder and fill in its name, id, version and languages.
 *
 *   node scaffold.mjs <target-dir> --title "My Academy" [--id my-academy] [--langs en,zh-Hant,ja] [--version 0.1.0]
 *
 * Refuses to write into a folder that already has files (it never overwrites). No dependencies; Node 18+.
 * For every non-English language it writes a locale file per namespace that is a copy of the English text, so the
 * site works at once. ?qa reports every string that is still identical to English in a non-English locale, so an
 * untranslated copy stays a finding until it is translated (or listed in PF.SITE.keepEnglish). */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const starter = resolve(here, '..', 'templates', 'starter');

const LABELS = { en: ['English', 'EN'], 'zh-Hant': ['繁體中文', '繁中'], 'zh-Hans': ['简体中文', '简中'], ja: ['日本語', 'JA'], ko: ['한국어', 'KO'], de: ['Deutsch', 'DE'], fr: ['Français', 'FR'], es: ['Español', 'ES'], pt: ['Português', 'PT'], it: ['Italiano', 'IT'], nl: ['Nederlands', 'NL'], vi: ['Tiếng Việt', 'VI'], th: ['ไทย', 'TH'], id: ['Bahasa Indonesia', 'ID'] };

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : dflt;
}
const fail = (m) => { console.error(JSON.stringify({ status: 'error', error: m })); process.exit(1); };

const target = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
if (!target) fail('usage: scaffold.mjs <target-dir> --title "Name" [--id slug] [--langs en,zh-Hant] [--version 0.1.0]');
const title = arg('title', null);
if (!title) fail('--title is required');
const id = arg('id', title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site');
const version = arg('version', '0.1.0');
const langs = arg('langs', 'en').split(',').map((s) => s.trim()).filter(Boolean);
if (!langs.includes('en')) langs.unshift('en'); // English is the fallback and the source language
const unknown = langs.filter((l) => !LABELS[l]);
if (unknown.length) fail('unknown language code(s): ' + unknown.join(', ') + '. Known: ' + Object.keys(LABELS).join(', '));

if (existsSync(target) && readdirSync(target).length) fail('target folder is not empty: ' + target + ' (scaffold never overwrites)');
mkdirSync(target, { recursive: true });
cpSync(starter, target, { recursive: true });

const langsJson = JSON.stringify(langs.map((c) => ({ code: c, label: LABELS[c][0], short: LABELS[c][1] })));
const fill = (s) => s.replaceAll('{{TITLE}}', title.replace(/'/g, "\\'")).replaceAll('{{ID}}', id).replaceAll('{{VERSION}}', version).replaceAll('{{LANGS_JSON}}', langsJson);

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) { const p = join(dir, f); statSync(p).isDirectory() ? walk(p, out) : out.push(p); }
  return out;
}
const touched = [];
for (const f of walk(target)) {
  if (!/\.(html|js|css)$/.test(f)) continue;
  const a = readFileSync(f, 'utf8'); const b = fill(a);
  if (a !== b) { writeFileSync(f, b); touched.push(f.slice(target.length + 1)); }
}
// index.html's <title> is plain text, not a JS string: undo the backslash escape there.
const idx = join(target, 'index.html');
writeFileSync(idx, readFileSync(idx, 'utf8').replaceAll("\\'", "'"));

// Other languages: start from the English text (same keys, so nothing renders as a missing-key marker).
const enDir = join(target, 'assets', 'locales', 'en');
for (const lang of langs.filter((l) => l !== 'en')) {
  const dir = join(target, 'assets', 'locales', lang);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(enDir)) {
    writeFileSync(join(dir, f), readFileSync(join(enDir, f), 'utf8').replace("PF.addLocale('en'", `PF.addLocale('${lang}'`).replace(/^/, `/* TODO translate: copy of the English text. Keep the keys; change only the values. */\n`));
  }
}
console.log(JSON.stringify({ status: 'ok', target, id, title, version, langs, filled: touched.length, next: ['open index.html', 'node verify.mjs ' + target] }, null, 2));
