#!/usr/bin/env node
/* nova-templar scaffold: copy the starter site into a new folder and fill in its name, id, version and languages.
 *
 *   node scaffold.mjs <target-dir> --title "My Academy" [--id my-academy] [--langs en,zh-Hant,ja] [--source zh-Hant] [--version 1.0.0]
 *                     [--deck] [--author "Name"] [--logo path/to/logo.svg]
 *   node scaffold.mjs <site-dir> --update            refresh the template files of an existing site (see below)
 *
 * The title and version are always shown in the top bar. A logo and an author line are shown ONLY when given here:
 * the template has none of its own. --deck adds the guidebook reader (templates/deck): chapters written as readable
 * pages with explanations that double as narration and subtitles, key points, hands-on widgets, settings with subtitle
 * and voice import / export. It is built from deck/slides.json + deck/text.<lang>.json by deck-build.mjs.
 *
 * Without --update it refuses to write into a folder that already has files. --update overwrites ONLY template code
 * (css, js/core, js/deck, js/sim/engine.js, index.html) and never touches content: deck/, narration/, assets/media,
 * assets/audio, assets/locales, assets/js/content. Run deck-build.mjs afterwards. No dependencies; Node 18+.
 * For every non-English language it writes locale files that copy the English text so the site works at once; ?qa reports
 * every string that is still identical to English until it is translated (or listed in PF.SITE.keepEnglish). */
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tpl = (...p) => resolve(here, '..', 'templates', ...p);
const LABELS = { en: ['English', 'EN'], 'zh-Hant': ['繁體中文', '繁中'], 'zh-Hans': ['简体中文', '简中'], ja: ['日本語', 'JA'], ko: ['한국어', 'KO'], de: ['Deutsch', 'DE'], fr: ['Français', 'FR'], es: ['Español', 'ES'], pt: ['Português', 'PT'], it: ['Italiano', 'IT'], nl: ['Nederlands', 'NL'], vi: ['Tiếng Việt', 'VI'], th: ['ไทย', 'TH'], id: ['Bahasa Indonesia', 'ID'] };
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : dflt; };
const fail = (m) => { console.error(JSON.stringify({ status: 'error', error: m })); process.exit(1); };
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const jsStr = (s) => s.replace(/[\\']/g, '\\$&');   // inside a single-quoted JS string
const walk = (dir, out = []) => { for (const f of readdirSync(dir)) { const p = join(dir, f); statSync(p).isDirectory() ? walk(p, out) : out.push(p); } return out; };

const target = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
if (!target) fail('usage: scaffold.mjs <target-dir> --title "Name" [--id slug] [--langs en,zh-Hant] [--version 1.0.0] [--deck] [--author "Name"] [--logo file]   |   scaffold.mjs <site-dir> --update');
const UPDATE = process.argv.includes('--update');

/** index.html with the script / style tags a deck site needs (or without them). */
function indexHtml(deck, title, version) {
  const tags = deck ? {
    DECK_OVERRIDES: '<script src="assets/js/content/overrides.js"></script>',
    DECK_CSS: '<link rel="stylesheet" href="assets/css/deck.css">\n  <link rel="stylesheet" href="assets/css/layouts.css">',
    DECK_LOCALE: '<script src="assets/locales/en/deck.js"></script>',
    DECK_JS: '<script src="assets/js/content/deck.js"></script>\n  <script src="assets/js/deck/widgets.js"></script>\n  <script src="assets/js/deck/layouts.js"></script>\n  <script src="assets/js/deck/charts.js"></script>\n  <script src="assets/js/deck/io.js"></script>\n  <script src="assets/js/deck/deck.js"></script>\n  <script src="assets/js/deck/settings.js"></script>',
  } : { DECK_OVERRIDES: '', DECK_CSS: '', DECK_LOCALE: '', DECK_JS: '' };
  let html = readFileSync(tpl('starter', 'index.html'), 'utf8');
  for (const [k, v] of Object.entries(tags)) html = html.replace(new RegExp('[ \\t]*<!--' + k + '-->\\r?\\n?'), v ? '  ' + v + '\n' : '');
  return html.replaceAll('{{TITLE}}', () => esc(title)).replaceAll('{{VERSION}}', () => version);
}

/** admin.html = the site's own index.html (same site, same look, same added scripts) plus the editor: its stylesheet and script. */
function adminHtml(index) {
  const css = '<link rel="stylesheet" href="assets/css/admin.css">', deckCss = /<link rel="stylesheet" href="assets\/css\/deck\.css">/;
  let html = index.replace(/<meta charset="UTF-8">/i, (m) => m + '\n  <meta name="robots" content="noindex">');
  html = deckCss.test(html) ? html.replace(deckCss, (m) => m + '\n  ' + css) : html.replace('</head>', () => '  ' + css + '\n</head>');
  html = /<body[^>]*\sclass="/.test(html) ? html.replace(/(<body[^>]*\sclass=")/, '$1admin ') : html.replace('<body', '<body class="admin"');
  return html.replace('</body>', () => '  <!-- The author\'s editor: the same site as index.html with editing added. Open it through author.cmd: it then saves into this folder by itself. Delete this file, author.cmd, author.ps1 and author.mjs before handing the site to readers. -->\n  <script src="assets/js/admin/admin.js"></script>\n</body>');
}

if (UPDATE) {
  const sitePath = join(target, 'assets', 'js', 'content', 'site.js');
  if (!existsSync(sitePath)) fail('not a nova-templar site (no assets/js/content/site.js): ' + target);
  let site = readFileSync(sitePath, 'utf8');
  const title = /title:\s*'((?:[^'\\]|\\.)*)'/.exec(site)?.[1]?.replace(/\\(.)/g, '$1') || 'Site', version = /version:\s*'([^']*)'/.exec(site)?.[1] || '1.0.0';
  const deck = existsSync(join(target, 'deck', 'slides.json')) || existsSync(join(target, 'assets', 'js', 'deck', 'deck.js'));
  const copied = [];
  const stamp = new Date().toISOString().replace(/[:.]/g, '-'), backups = [];
  const rel = (p) => p.slice(target.length + 1).replaceAll('\\', '/');
  const lf = (s) => s.replace(/\r\n/g, '\n');
  const backup = (to) => { const b = join(target, '.templar-backup', stamp, rel(to)); mkdirSync(dirname(b), { recursive: true }); copyFileSync(to, b); backups.push(rel(to)); };
  const put = (from, to) => {
    // A file that differs only in line endings (git on Windows) is already current. A site may have been customised: keep a copy of every file whose content changes.
    if (existsSync(to)) { if (lf(readFileSync(from, 'utf8')) === lf(readFileSync(to, 'utf8'))) return; backup(to); }
    mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); copied.push(rel(to));
  };
  // Template code that is safe to refresh. (locales and content are generated or authored: never touched.)
  for (const rel of ['assets/css/base.css', 'assets/css/sim.css', 'assets/css/motion.css', 'assets/js/core/motion.js', 'assets/js/core/util.js', 'assets/js/core/i18n.js', 'assets/js/core/store.js', 'assets/js/core/narr.js', 'assets/js/core/host.js', 'assets/js/core/platform.js', 'assets/js/sim/engine.js', 'assets/js/sim/kit.js', 'assets/js/sim/declared.js']) put(tpl('starter', rel), join(target, rel));
  if (deck) for (const rel of ['assets/css/deck.css', 'assets/css/layouts.css', 'assets/js/deck/deck.js', 'assets/js/deck/widgets.js', 'assets/js/deck/layouts.js', 'assets/js/deck/charts.js', 'assets/js/deck/io.js', 'assets/js/deck/settings.js', 'assets/css/admin.css', 'assets/js/admin/admin.js']) put(tpl('deck', rel), join(target, rel));
  // The author's editor (admin.html) and the author's saved changes (overrides.js): the editor is code and is refreshed; the changes are content and are only created when missing.
  if (deck) for (const n of ['author.cmd', 'author.ps1', 'author.mjs']) put(tpl('deck', n), join(target, n));
  if (deck) {
    const ov = join(target, 'assets', 'js', 'content', 'overrides.js'); if (!existsSync(ov)) put(tpl('deck', 'assets/js/content/overrides.js'), ov);
  }
  const audio = join(target, 'assets', 'js', 'content', 'audio.js');
  if (!existsSync(audio)) put(tpl('starter', 'assets/js/content/audio.js'), audio);
  // index.html is never regenerated (it may be customised): only the tags the current template needs are inserted when missing.
  const idxPath = join(target, 'index.html'), manual = [];
  if (!existsSync(idxPath)) { writeFileSync(idxPath, indexHtml(deck, title, version)); copied.push('index.html'); }
  else {
    let html = readFileSync(idxPath, 'utf8'); const before = html;
    const tag = (src) => '<script src="' + src + '"></script>';
    const ensure = (src, where, anchor) => {
      if (html.includes(src)) return;
      const m = new RegExp('([ \t]*)<script src="' + anchor.replace(/[./]/g, '\\$&') + '"></script>').exec(html);
      if (!m) { manual.push(src + ' (add it ' + where + ' ' + anchor + ')'); return; }
      html = where === 'before' ? html.replace(m[0], m[1] + tag(src) + '\n' + m[0]) : html.replace(m[0], m[0] + '\n' + m[1] + tag(src));
    };
    ensure('assets/js/content/audio.js', 'before', 'assets/js/core/narr.js');
    ensure('assets/js/core/host.js', 'before', 'assets/js/core/platform.js');
    ensure('assets/js/core/motion.js', 'before', 'assets/js/core/host.js');
    if (!html.includes('assets/css/motion.css')) html = html.replace(/([ \t]*)<link rel="stylesheet" href="assets\/css\/sim\.css">/, (m, sp) => m + '\n' + sp + '<link rel="stylesheet" href="assets/css/motion.css">');
    ensure('assets/js/sim/kit.js', 'after', 'assets/js/sim/engine.js');
    ensure('assets/js/sim/declared.js', 'after', 'assets/js/sim/kit.js');
    if (deck) ensure('assets/js/content/overrides.js', 'after', 'assets/js/content/site.js');
    if (deck) { ensure('assets/js/deck/io.js', 'before', 'assets/js/deck/deck.js'); ensure('assets/js/deck/settings.js', 'after', 'assets/js/deck/deck.js'); ensure('assets/js/deck/layouts.js', 'after', 'assets/js/deck/widgets.js'); ensure('assets/js/deck/charts.js', 'after', 'assets/js/deck/layouts.js'); if (!html.includes('assets/css/deck.css')) html = html.replace('</head>', '  <link rel="stylesheet" href="assets/css/deck.css">\n</head>'); if (!html.includes('assets/css/layouts.css')) html = html.replace(/([ \t]*)<link rel="stylesheet" href="assets\/css\/deck\.css">/, (m, sp) => m + '\n' + sp + '<link rel="stylesheet" href="assets/css/layouts.css">'); }
    if (html !== before) { backup(idxPath); writeFileSync(idxPath, html); copied.push('index.html (tags added)'); }
  }
  if (deck) { const ad = join(target, 'admin.html'), adSrc = adminHtml(readFileSync(idxPath, 'utf8')); if (!existsSync(ad) || lf(readFileSync(ad, 'utf8')) !== lf(adSrc)) { if (existsSync(ad)) backup(ad); writeFileSync(ad, adSrc); copied.push('admin.html'); } }
  // Settings added after the site was created: keep what is there, add what is missing.
  let patched = false;
  if (!/\bmotion\s*:/.test(site)) { site = site.replace(/(\n(\s*)hostOrigins:[^\n]*)/, "$1\n$2motion: { theme: 'calm' },   // motion presets by name (assets/js/core/motion.js)"); patched = true; }
  if (!/\blogo\s*:/.test(site)) { site = site.replace(/(version:\s*'[^']*',)/, "$1\n    logo: null,   // path to a logo image, e.g. 'assets/img/brand/logo.svg'. Shown only when set.\n    author: null, // a name / team line. Shown only when set."); patched = true; }
  // --update --langs en,ja : languages the site does not have yet are added (never removed), starting from the English text.
  const added = [], wantLangs = arg('langs', '').split(',').map((s) => s.trim()).filter(Boolean), lm = /(\blangs:\s*)(\[.*\])(\s*,)/.exec(site);
  if (wantLangs.length && lm) {
    let have; try { have = JSON.parse(lm[2]); } catch (e) { have = null; }
    const bad = wantLangs.filter((l) => !LABELS[l]);
    if (bad.length) fail('unknown language code(s): ' + bad.join(', ') + '. Known: ' + Object.keys(LABELS).join(', '));
    if (have) for (const l of wantLangs) {
      if (have.some((x) => x.code === l)) continue;
      have.push({ code: l, label: LABELS[l][0], short: LABELS[l][1] }); added.push(l);
      const enDir = join(target, 'assets', 'locales', 'en'), dir = join(target, 'assets', 'locales', l);
      mkdirSync(dir, { recursive: true });
      // A file deck-build generated keeps its first line, so deck-build still knows it may write it again.
      for (const f of readdirSync(enDir)) if (!existsSync(join(dir, f))) { const src = readFileSync(join(enDir, f), 'utf8').replace("PF.addLocale('en'", "PF.addLocale('" + l + "'"); writeFileSync(join(dir, f), (/^\/\* GENERATED/.test(src) ? '' : '/* TODO translate: copy of the English text. Keep the keys; change only the values. */' + String.fromCharCode(10)) + src); }
    }
    if (added.length) { site = site.replace(lm[0], () => lm[1] + JSON.stringify(have) + lm[3]); patched = true; }
  }
  // --update --source zh-Hant : the language the text is written in. English leaves the language menu when the text is written in
  // another language and --langs does not ask for it (its files stay: they are the fallback).
  const wantSource = arg('source', null), hidden = [];
  if (wantSource) {
    if (!LABELS[wantSource]) fail('unknown language code(s): ' + wantSource + '. Known: ' + Object.keys(LABELS).join(', '));
    const cur = (/\bsource:\s*'([\w-]+)'/.exec(site) || [])[1], lm2 = /(\blangs:\s*)(\[.*\])(\s*,)/.exec(site);
    if (cur && cur !== wantSource) { site = site.replace(/(\bsource:\s*)'[\w-]+'/, (m, a) => a + "'" + wantSource + "'"); patched = true; }
    else if (!cur && lm2) { site = site.replace(lm2[0], () => lm2[0] + String.fromCharCode(10) + "    source: '" + wantSource + "', // the language the text is written in"); patched = true; }
    if (lm2 && wantSource !== 'en' && wantLangs.length && !wantLangs.includes('en')) {
      let have; try { have = JSON.parse(/(\blangs:\s*)(\[.*\])(\s*,)/.exec(site)[2]); } catch (e) { have = null; }
      const kept = have ? have.filter((x) => x.code !== 'en') : [];
      if (have && kept.length && kept.length !== have.length && kept.some((x) => x.code === wantSource)) { site = site.replace(/(\blangs:\s*)(\[.*\])(\s*,)/, (m, a, b, c) => a + JSON.stringify(kept) + c); patched = true; hidden.push('en'); }
    }
  }
  if (patched) writeFileSync(sitePath, site);
  console.log(JSON.stringify({ status: 'ok', mode: 'update', target, deck, refreshed: copied.length ? copied : 'already up to date', backedUp: backups.length ? { folder: '.templar-backup/' + stamp, files: backups } : undefined, indexNeedsManualTags: manual.length ? manual : undefined, siteJsPatched: patched, languagesAdded: added.length ? added : undefined, languagesHidden: hidden.length ? hidden : undefined, next: deck ? ['node deck-build.mjs ' + target, 'node export-narration.mjs ' + target, 'open index.html?qa'] : ['open index.html?qa'] }, null, 2));
  process.exit(0);
}

const title = arg('title', null);
if (!title) fail('--title is required');
const id = arg('id', title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site');
const version = arg('version', '1.0.0');
const author = arg('author', null);
const logoSrc = arg('logo', null);
if (logoSrc && !existsSync(resolve(logoSrc))) fail('--logo file not found: ' + logoSrc);
const langs = arg('langs', 'en').split(',').map((s) => s.trim()).filter(Boolean);
// English is the fallback and, unless --source names another language, the language the text is written in. A site written in
// another language that does not list "en" keeps the English files as its fallback but never offers English to readers.
const source = arg('source', 'en');
if (!langs.includes('en') && source === 'en') langs.unshift('en');
if (!langs.includes(source)) langs.unshift(source);
const unknown = langs.filter((l) => !LABELS[l]);
if (unknown.length) fail('unknown language code(s): ' + unknown.join(', ') + '. Known: ' + Object.keys(LABELS).join(', '));

if (existsSync(target) && readdirSync(target).length) fail('target folder is not empty: ' + target + ' (scaffold never overwrites; use --update to refresh the template code of an existing site)');
mkdirSync(target, { recursive: true });
cpSync(tpl('starter'), target, { recursive: true });
const deck = process.argv.includes('--deck');
if (deck) {
  cpSync(tpl('deck'), target, { recursive: true });
  // The reader's own button text, so the site renders before deck-build has run (deck-build later regenerates this file).
  const ui = JSON.parse(readFileSync(tpl('deck-ui', 'en.json'), 'utf8'));
  const body = '/* GENERATED by scripts/deck-build.mjs. Edit deck/text.en.json, not this file. */' + String.fromCharCode(10) + "PF.addLocale('en', 'deck', " + JSON.stringify({ ui: ui.ui }, null, 1) + ');' + String.fromCharCode(10);
  writeFileSync(join(target, 'assets', 'locales', 'en', 'deck.js'), body);
}
let logoPath = null;
if (logoSrc) { mkdirSync(join(target, 'assets', 'img', 'brand'), { recursive: true }); logoPath = 'assets/img/brand/' + basename(logoSrc); copyFileSync(resolve(logoSrc), join(target, logoPath)); }
writeFileSync(join(target, 'index.html'), indexHtml(deck, title, version));
if (deck) writeFileSync(join(target, 'admin.html'), adminHtml(indexHtml(deck, title, version)));
if (deck) for (const n of ['author.cmd', 'author.ps1', 'author.mjs']) copyFileSync(tpl('deck', n), join(target, n));

const langsJson = JSON.stringify(langs.map((c) => ({ code: c, label: LABELS[c][0], short: LABELS[c][1] })));
const fill = (s) => s.replaceAll('{{TITLE}}', () => jsStr(title)).replaceAll('{{ID}}', id).replaceAll('{{VERSION}}', version).replaceAll('{{LANGS_JSON}}', langsJson).replaceAll('{{SOURCE}}', source).replaceAll('{{DECK_NS}}', deck ? ", 'deck'" : '').replaceAll('{{LOGO_JSON}}', JSON.stringify(logoPath)).replaceAll('{{AUTHOR_JSON}}', JSON.stringify(author));
const touched = [];
for (const f of walk(target)) {
  if (!/\.(js|css)$/.test(f)) continue;
  const a = readFileSync(f, 'utf8'); const b = fill(a);
  if (a !== b) { writeFileSync(f, b); touched.push(f.slice(target.length + 1)); }
}

// Other languages: start from the English text (same keys, so nothing renders as a missing-key marker).
const enDir = join(target, 'assets', 'locales', 'en');
for (const lang of langs.filter((l) => l !== 'en')) {
  const dir = join(target, 'assets', 'locales', lang);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(enDir)) writeFileSync(join(dir, f), readFileSync(join(enDir, f), 'utf8').replace("PF.addLocale('en'", `PF.addLocale('${lang}'`).replace(/^/, `/* TODO translate: copy of the English text. Keep the keys; change only the values. */\n`));
}
console.log(JSON.stringify({ status: 'ok', target, id, title, version, author, logo: logoPath, langs, filled: touched.length, deck, next: deck ? ['write deck/slides.json + deck/text.<lang>.json (or node deck-import.mjs <file.pptx> ' + target + ')', 'node deck-build.mjs ' + target, 'node export-narration.mjs ' + target, 'open index.html?qa', 'node verify.mjs ' + target] : ['open index.html', 'node verify.mjs ' + target] }, null, 2));
