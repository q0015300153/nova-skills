#!/usr/bin/env node
/* nova-templar add-module: install an optional advanced module into an existing site.
 *   node add-module.mjs <module> <site-dir> [--dry]        modules: achievements, tour
 * Copies modules/<module>/files/** into the site (an existing file that differs is first copied to .templar-backup/<ts>/),
 * adds the stylesheet / script tags to index.html and the text namespace to content/site.js. Safe to run again. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), dry = process.argv.includes('--dry');
const [name, siteArg] = args;
const modDir = name && resolve(here, '..', 'modules', name, 'files');
if (!name || !siteArg || !existsSync(modDir)) { console.error('usage: add-module.mjs <module> <site-dir> [--dry]   (modules: ' + readdirSync(resolve(here, '..', 'modules')).join(', ') + ')'); process.exit(2); }
const site = resolve(siteArg);
const siteJs = join(site, 'assets/js/content/site.js'), indexHtml = join(site, 'index.html'), adminHtml = join(site, 'admin.html');
if (!existsSync(siteJs) || !existsSync(indexHtml)) { console.error('not a nova-templar site: ' + site); process.exit(2); }
if (!existsSync(join(site, 'assets/js/core/host.js'))) { console.error('this site predates the module hooks: run  scaffold.mjs <dir> --update  first'); process.exit(2); }

const MODULES = {
  achievements: {
    css: ['assets/css/achievements.css'],
    scripts: [['assets/js/content/achievements.js', 'before', 'assets/js/core/host.js'], ['assets/js/modules/achievements.js', 'before', 'assets/js/core/host.js']],
    locale: { ns: 'ach', after: 'assets/locales/en/sim.js' },
  },
};
MODULES.tour = { css: ['assets/css/tour.css'], scripts: [['assets/js/modules/tour.js', 'after', 'assets/js/deck/settings.js']] };
const mod = MODULES[name];
if (name === 'tour' && !existsSync(join(site, 'assets/js/deck/deck.js'))) { console.error('the tour module needs a guidebook site (scaffold.mjs --deck)'); process.exit(2); }
if (!mod) { console.error('unknown module ' + name); process.exit(2); }

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const copied = [], backups = [], manual = [];
const langs = [...readFileSync(siteJs, 'utf8').matchAll(/["']?code["']?:\s*["']([^"']+)["']/g)].map((m) => m[1]);

function walk(d) { return readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }); }
for (const from of walk(modDir)) {
  const rel = relative(modDir, from).split(sep).join('/');
  const m = /^assets\/locales\/([^/]+)\//.exec(rel);
  if (m && !langs.includes(m[1])) continue;                                   // only the site's languages
  const to = join(site, rel);
  let text = readFileSync(from, 'utf8');
  if (rel === 'assets/js/content/achievements.js' && langs.length < 2) text = text.split('\n').filter((l) => !l.includes("id: 'polyglot'")).join('\n');   // a one-language site cannot earn it
  if (existsSync(to)) {
    if (readFileSync(to, 'utf8') === text) continue;
    if (/content\//.test(rel)) { manual.push(rel + ' already exists and was kept (it holds the site\'s own definitions)'); continue; }
    const b = join(site, '.templar-backup', stamp, rel); if (!dry) { mkdirSync(dirname(b), { recursive: true }); copyFileSync(to, b); } backups.push(rel);
  }
  if (!dry) { mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); }
  copied.push(rel);
}
// languages the site has that the module does not ship: start from the English text so the site works, ?qa reports it as untranslated
if (mod.locale) for (const l of langs) {
  const to = join(site, 'assets/locales', l, mod.locale.ns + '.js');
  if (existsSync(to) || dry) continue;
  const en = join(modDir, 'assets/locales/en', mod.locale.ns + '.js');
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, '/* TODO translate: copy of the English text. Keep the keys; change only the values. */\n' + readFileSync(en, 'utf8').replace("PF.addLocale('en'", `PF.addLocale('${l}'`)); copied.push('assets/locales/' + l + '/' + mod.locale.ns + '.js');
}

// index.html, and admin.html (the author's editor shows the same site) when the site has one
const pages = [indexHtml, adminHtml].filter((p) => existsSync(p)).map((p) => {
let html = readFileSync(p, 'utf8'); const nl = html.includes('\r\n') ? '\r\n' : '\n';
const tag = (src) => `<script src="${src}"></script>`;
const place = (src, where, anchor) => {
  if (html.includes(src)) return;
  const re = new RegExp('([ \t]*)<script src="' + anchor.replace(/[./]/g, (c) => '[' + c + ']') + '"></script>'), m = re.exec(html);
  if (!m) { manual.push(src + ' (add ' + where + ' ' + anchor + ')'); return; }
  html = where === 'before' ? html.replace(m[0], () => m[1] + tag(src) + nl + m[0]) : html.replace(m[0], () => m[0] + nl + m[1] + tag(src));
};
mod.css.forEach((c) => { if (!html.includes(c)) html = html.replace('</head>', () => `  <link rel="stylesheet" href="${c}">${nl}</head>`); });
if (mod.locale) place('assets/locales/en/' + mod.locale.ns + '.js', 'after', mod.locale.after);
mod.scripts.forEach(([s, w, a]) => place(s, w, a));
return [p, html]; });
// content/site.js namespace
let sj = readFileSync(siteJs, 'utf8');
if (mod.locale && !new RegExp("namespaces:[^\\]]*'" + mod.locale.ns + "'").test(sj)) {
  const next = sj.replace(/(namespaces:\s*\[[^\]]*?)(\s*\])/, (m0, a, b) => a + ", '" + mod.locale.ns + "'" + b);
  if (next === sj) manual.push("add '" + mod.locale.ns + "' to PF.SITE.namespaces in content/site.js"); else sj = next;
}
if (!dry) { pages.forEach(([p, html]) => writeFileSync(p, html)); writeFileSync(siteJs, sj); }
console.log(JSON.stringify({ module: name, site, dry, copied, backups, manual: [...new Set(manual)], next: name === 'tour' ? 'Open index.html in a visible browser: the dock at the bottom plays the narration. Record voice packs in admin.html, then open index.html?qa (findings 0).' : 'Edit assets/js/content/achievements.js and the ach locale files for this course, then open index.html?qa (findings 0).' }, null, 2));
