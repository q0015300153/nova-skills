#!/usr/bin/env node
/* nova-templar deck-build: turn the deck's JSON sources into the files the site loads.
 *
 *   node deck-build.mjs <site-dir>
 *
 *   node deck-build.mjs <site-dir> --layouts     also list the layout of every section (named or picked) in the report
 *
 * Reads    <site>/deck/slides.json       structure (language-neutral): layouts, points, charts, media, widgets, labs, tables, keepEnglish
 *          <site>/deck/text.<lang>.json  words for one language: site{title,tagline}, ui{…}, wg{…}, sim{labs{…}}, <slideId>{title,lead,note,points[],cols,axes,center,chart,cues[],w{}}
 *          the skill's templates/deck/assets/js/deck/{layouts,charts}.js   what each layout needs (so a section that does not fit its layout is reported)
 *          <site>/deck/source.json       (optional, from deck-import.mjs) supplies each slide's source links
 *          the skill's templates/deck-ui/<lang>.json   button and menu text for en, zh-Hant, zh-Hans, ja, ko, de, fr, es (a site's own "ui" wins)
 *          <site>/deck/inbox/*.json       narration readers added on pages and exported from Settings → Your data (folded in, then moved to inbox/done/)
 *          <site>/deck/additions.json     every added narration: { items: [{ id, slide, at, text: { <lang>: "..." } }] }
 * Writes   assets/js/content/deck.js          PF.DECK (structure)
 *          assets/js/content/audio.js         PF.AUDIO: the voice clips found in assets/audio/<lang>/ (a page on disk cannot list a folder)
 *          assets/locales/<lang>/{common,deck}.js   (learn.js and sim.js only while they hold no lessons or labs of the site's own)
 *          deck/translate-todo.json + .md     added narration still missing in some language: translate it into additions.json, run again
 * Prints a JSON report: per language the slides with missing text, mismatching cue/point counts and over-long cues; "layout" lists
 * sections whose data does not fit the layout they name (status gaps); "layoutAdvice" is advice on variety and fit (never blocks).
 * Exit code 1 when English (the fallback) is incomplete; other languages with gaps are reported, and ?qa keeps flagging them. */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const uiDir = resolve(here, '..', 'templates', 'deck-ui');
const site = process.argv[2] ? resolve(process.argv[2]) : null;
const fail = (m) => { console.error(JSON.stringify({ status: 'error', error: m })); process.exit(1); };
if (!site || !existsSync(join(site, 'deck', 'slides.json'))) fail('usage: deck-build.mjs <site-dir> (needs <site-dir>/deck/slides.json; scaffold with --deck first)');
// A hand-written JSON file with a slip in it must name the file and the place, not print a stack trace.
const readJson = (p) => { const src = readFileSync(p, 'utf8').replace(/^﻿/, ''); try { return JSON.parse(src); } catch (e) { const at = /position (\d+)/.exec(e.message); fail(p.slice(site.length + 1).replaceAll('\\', '/') + ' is not valid JSON' + (at ? ' (line ' + src.slice(0, +at[1]).split('\n').length + ')' : '') + ': ' + e.message); } };
const struct = readJson(join(site, 'deck', 'slides.json'));
const slides = struct.slides;
if (!Array.isArray(slides)) fail('deck/slides.json needs a "slides" array');
const ids = new Set();
for (const s of slides) { if (!s.id || ids.has(s.id)) fail('slide ids must be unique and present: ' + s.id); ids.add(s.id); }

// Site languages come from the site's own settings, so a language added there is built here too.
const siteJs = readFileSync(join(site, 'assets', 'js', 'content', 'site.js'), 'utf8');
const langs = [...siteJs.matchAll(/["']?code["']?\s*:\s*["']([^"']+)["']/g)].map((m) => m[1]);
// English is the fallback every page reads when a key is missing. A site written in another language ("source" in site.js) that does
// not list "en" never offers English: its fallback is then filled from the text of the source language.
const srcLang = (/\bsource\s*:\s*["']([\w-]+)["']/.exec(siteJs) || [])[1] || 'en';
const hiddenEn = !langs.includes('en');
if (hiddenEn && (srcLang === 'en' || !langs.includes(srcLang))) fail('English must be one of the site languages (it is the fallback), unless "source" in site.js names another language of the site');
const baseFile = join(site, 'deck', 'text.' + (hiddenEn ? srcLang : 'en') + '.json'), baseName = hiddenEn ? 'the ' + srcLang + ' text' : 'English';

// ---- Added narration: fold new inbox files into deck/additions.json (ids are never renumbered: audio is named after them).
const addPath = join(site, 'deck', 'additions.json');
const additions = existsSync(addPath) ? readJson(addPath) : { items: [] };
additions.items = additions.items || [];
const inboxDir = join(site, 'deck', 'inbox');
const merged = [];
if (existsSync(inboxDir)) {
  for (const f of readdirSync(inboxDir).filter((x) => x.endsWith('.json'))) {
    let data; try { data = JSON.parse(readFileSync(join(inboxDir, f), 'utf8')); } catch (e) { merged.push({ file: f, error: 'not valid JSON' }); continue; }
    let n = 0;
    for (const it of data.items || []) {
      if (!it.slide || !ids.has(it.slide) || !it.text || !it.lang) { merged.push({ file: f, skipped: it.id || '?', why: 'unknown section or empty text' }); continue; }
      const same = additions.items.find((a) => a.id === it.id);
      if (same && same.text[it.lang] === it.text) continue;                       // already folded in
      let id = it.id;
      if (!id || same) { let k = 0; additions.items.concat([]).forEach((a) => { const m = new RegExp('^' + it.slide + '-u(\\d+)$').exec(a.id); if (m) k = Math.max(k, +m[1]); }); id = it.slide + '-u' + (k + 1); }
      additions.items.push({ id, slide: it.slide, at: it.at || 'end', text: { [it.lang]: it.text } }); n++;
    }
    mkdirSync(join(inboxDir, 'done'), { recursive: true });
    renameSync(join(inboxDir, f), join(inboxDir, 'done', f));
    merged.push({ file: f, added: n });
  }
}
if (merged.length || existsSync(addPath)) writeFileSync(addPath, JSON.stringify(additions, null, 1));

// Structure -> PF.DECK, adding each slide's links from the imported deck when it has some and the slide does not set its own.
let source = null;
const srcPath = join(site, 'deck', 'source.json');
if (existsSync(srcPath)) source = readJson(srcPath);
const deck = slides.map((s) => {
  const out = { ...s };
  const m = /^s(\d+)$/.exec(s.id);
  if (!('links' in s) && source && m) { const src = source.slides[Number(m[1]) - 1]; if (src && src.links.length) out.links = src.links.map((l) => ({ url: l.url, t: l.text })); }
  return out;
});
const keep = (struct.keepEnglish || []).map((k) => 'deck.' + k);
// A word the shipped interface text of a language shares with English ("Menu", "Sources" in French) is translated, not forgotten: ?qa is told so, per language.
if (existsSync(join(uiDir, 'en.json'))) {
  const enUi = readJson(join(uiDir, 'en.json'));
  const same = (a, b, p, out) => { Object.keys(a || {}).forEach((k) => { if (a[k] && typeof a[k] === 'object') same(a[k], (b || {})[k], p + k + '.', out); else if (b && a[k] === b[k]) out.push(p + k); }); return out; };
  langs.filter((l) => l !== 'en' && existsSync(join(uiDir, l + '.json'))).forEach((l) => {
    const t = readJson(join(uiDir, l + '.json'));
    [...same(enUi.common, t.common, 'common.', []), ...same(enUi.ui, t.ui, 'deck.ui.', []), ...same((enUi.sim || {}).ui, (t.sim || {}).ui, 'sim.ui.', [])].forEach((path) => keep.push(l + ':' + path));
  });
}

// ---- Layouts: what each one needs comes from the same files the site runs (no second list to keep in step).
const LY = (() => {
  const PF = { util: { h: () => ({}), md: (x) => x, icon: () => ({}), escapeHtml: (x) => x }, t: (k) => k, i18n: { lang: 'en' } };
  try { for (const f of ['layouts.js', 'charts.js']) new Function('window', 'PF', readFileSync(resolve(here, '..', 'templates', 'deck', 'assets', 'js', 'deck', f), 'utf8'))({ PF }, PF); return PF.deckLayouts; } catch (e) { return null; }
})();
const isNum = (x) => typeof x === 'number' && isFinite(x);
/** Does this group of points fit the layout? Returns what is missing, in words the author can act on. */
function fits(name, ps, tps, s, en) {
  const m = LY.META[name], out = [];
  if (!m) return ['unknown layout "' + name + '"'];
  if (ps.length < m.n[0] || ps.length > m.n[1]) out.push('"' + name + '" takes ' + (m.n[0] === m.n[1] ? m.n[0] : m.n[0] + ' to ' + m.n[1]) + ' points, it has ' + ps.length);
  const need = { v: () => ps.every((p) => isNum(p.v) || (Array.isArray(p.v) && p.v.every(isNum))) || 'a number "v" on every point', v2: () => ps.every((p) => Array.isArray(p.v) && p.v.length === 2 && p.v.every(isNum)) || 'a pair "v": [a, b] on every point', vs: () => ps.every((p) => Array.isArray(p.v) && p.v.length >= 2 && p.v.every(isNum)) || 'a list "v": [...] on every point',
    stat: () => ps.every((p) => p.stat || isNum(p.v)) || 'a figure "stat" on every point', tone: () => ps.some((p) => p.tone) || '"tone" on the points', at: () => ps.some((p) => p.at) || '"at": [x, y] on the points', media: () => (s.media || []).length > 0 || 'a picture in "media"',
    tag: () => tps.every((t) => t && t.tag) || '"tag" in the text of every point', c: () => tps.every((t) => t && Array.isArray(t.c) && t.c.length) || 'cells "c": [...] in the text of every point', cols: () => Array.isArray(en.cols) || '"cols" in the text', axes: () => !!en.axes || '"axes" in the text', center: () => !!en.center || '"center" in the text' };
  (m.need || []).forEach((k) => { const r = need[k] ? need[k]() : true; if (r !== true) out.push('"' + name + '" needs ' + r); });
  return out;
}
const banner = '/* GENERATED by scripts/deck-build.mjs from deck/slides.json. Do not edit by hand. */\n';
mkdirSync(join(site, 'assets', 'js', 'content'), { recursive: true });
writeFileSync(join(site, 'assets', 'js', 'content', 'deck.js'), banner + 'window.PF = window.PF || {};\nPF.DECK = ' + JSON.stringify(deck, null, 1) + ';\n' + (keep.length ? 'PF.SITE.keepEnglish = (PF.SITE.keepEnglish || []).concat(' + JSON.stringify(keep) + ');\n' : ''));

// ---- Voice clips present in assets/audio/<lang>/ -> PF.AUDIO
const audio = {};
for (const lang of langs) {
  const dir = join(site, 'assets', 'audio', lang);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) { const m = /^(.+)\.(mp3|m4a|ogg|wav)$/i.exec(f); if (m) (audio[lang] = audio[lang] || {})[m[1]] = m[2].toLowerCase(); }
}
writeFileSync(join(site, 'assets', 'js', 'content', 'audio.js'), '/* GENERATED by scripts/deck-build.mjs from the files in assets/audio/<lang>/. A page opened from disk cannot list a folder, so the list lives here. */\nwindow.PF = window.PF || {};\nPF.AUDIO = ' + JSON.stringify(audio, null, 1) + ';\n');

const report = { status: 'ok', slides: slides.length, langs: {}, cues: {}, additions: { total: additions.items.length, merged } };
const enAll = existsSync(baseFile) ? readJson(baseFile) : {};
if (LY) {
  const bad = [], advice = [], used = {}, map = LY.resolve(slides, enAll), secs = slides.filter((s) => s.layout !== 'chapter' && s.layout !== 'cover' && (s.points || []).length);
  let prev = null;
  for (const s of secs) {
    const en = enAll[s.id] || {}, tps = en.points || [], name = map[s.id], named = s.layout && LY.fn[s.layout];
    if (s.blocks && s.blocks.length) {
      const seen = new Set();
      for (const b of s.blocks) { const idx = b.pts || []; idx.forEach((i) => seen.add(i)); if (idx.some((i) => !s.points[i])) bad.push(s.id + ': a block names a point that does not exist'); else fits(b.layout, idx.map((i) => s.points[i]), idx.map((i) => tps[i]), s, en).forEach((x) => bad.push(s.id + ': ' + x)); used[b.layout] = (used[b.layout] || 0) + 1; }
      if (seen.size !== s.points.length) bad.push(s.id + ': the blocks show ' + seen.size + ' of ' + s.points.length + ' points');
    } else {
      if (s.layout && !named && !['widget', 'table', 'media', 'auto'].includes(s.layout)) bad.push(s.id + ': unknown layout "' + s.layout + '"');
      else fits(name, s.points, tps, s, en).forEach((x) => bad.push(s.id + ': ' + x));
      used[name] = (used[name] || 0) + 1;
      if (named) { const shape = LY.pick({ ...s, id: s.id }, en, null), g = (LY.META[shape] || {}).g; if (shape !== s.layout && LY.META[s.layout].g === 'cards' && g && g !== 'cards' && (LY.META[shape].need || []).length) advice.push(s.id + ': "' + s.layout + '", but the data has the shape of "' + shape + '" (' + LY.META[shape].best + ')'); }
      else advice.push(s.id + ': names no layout for its points; "' + name + '" was picked from the shape of the data. Name the layout that fits the content best.');
    }
    if (prev && prev.name === name && !s.blocks) advice.push(prev.id + ' and ' + s.id + ' follow each other with the same layout "' + name + '": vary one of them unless the content is truly parallel');
    prev = { id: s.id, name };
  }
  const top = Object.entries(used).sort((a, b) => b[1] - a[1])[0];
  if (secs.length >= 8 && top && top[1] / secs.length > 0.3) advice.push('"' + top[0] + '" draws ' + top[1] + ' of ' + secs.length + ' sections: the page looks the same from top to bottom. Read references/layouts.md and choose by content.');
  if (secs.length >= 8 && Object.keys(used).length < Math.min(8, Math.ceil(secs.length / 3))) advice.push('only ' + Object.keys(used).length + ' layouts for ' + secs.length + ' sections');
  report.layouts = { used, distinct: Object.keys(used).length, ...(process.argv.includes('--layouts') ? { sections: map } : {}) };
  if (bad.length) report.layout = bad;
  if (advice.length) report.layoutAdvice = advice;
}
// A practice screen named by a section must have its words (deck/text.<lang>.json -> sim.labs.<id>).
const labIds = [...new Set(slides.map((s) => s.lab).filter(Boolean))];
// A picture or video named in the structure but absent from the folder shows as a hole in the page.
const noFile = slides.flatMap((s) => (s.media || []).filter((m) => m.file && !/^(https?:|data:)/.test(m.file) && !existsSync(join(site, m.file))).map((m) => s.id + ': ' + m.file));
if (noFile.length) report.missingMedia = noFile;
// Lesson and lab text the site added by hand lives in learn.js / sim.js: the build writes those two only while they are still its own empty stubs.
const stubOnly = (p, ns) => { if (!existsSync(p)) return true; try { let d; new Function('PF', readFileSync(p, 'utf8'))({ addLocale: (l, n, data) => { d = data; } }); const k = Object.keys(d || {}); return ns === 'sim' ? k.every((x) => x === 'ui') && Object.keys((d || {}).ui || {}).every((x) => x === 'notInSim') : k.every((x) => x === 'modules' && !Object.keys(d.modules || {}).length); } catch (e) { return false; } };
const todo = [];
const EVENT_WORDS = { 'zh-Hant': /投影片|簡報|講者|本場|各位|大家好|問卷|感謝參與|感謝您的參與/, ja: /スライド|ご清聴|本日の発表/, ko: /슬라이드|발표자|청중/, de: /Folie|Vortrag|Referent|Präsentation/ };
const NOT_FOR_LEARNERS = [/\b(this|the|next|previous) slides?\b/i, /\b(this|the) (deck|presentation|talk|session)\b/i, /\b(presenter|speaker notes?)\b/i, /\b(machine[- ]translat|placeholder|lorem ipsum|TODO|TBD)\b/i, /\bdraft (text|translation)\b/i];
const en = {};
let enBad = false;
for (const lang of ['en', ...langs.filter((l) => l !== 'en')]) {
  const quiet = lang === 'en' && hiddenEn, wordingBefore = (report.wording || []).length;   // the fallback of a site without English: built, not reported
  const tp = quiet ? baseFile : join(site, 'deck', 'text.' + lang + '.json');
  const up = join(uiDir, lang + '.json');
  const tpl = existsSync(up) ? readJson(up) : (readJson(join(uiDir, 'en.json')));
  const text = existsSync(tp) ? readJson(tp) : null;
  const issues = [];
  if (!text) { issues.push('deck/text.' + lang + '.json is missing'); }
  const T = text || {};
  const dk = { ui: { ...tpl.ui, ...(T.ui || {}) } };
  if (T.wg) dk.wg = T.wg;
  labIds.forEach((id) => { if (text && !(((T.sim || {}).labs || {})[id] || {}).title) issues.push('practice screen "' + id + '" has no text (sim.labs.' + id + ')'); });
  let cueCount = 0;
  for (const s of slides) {
    const tx = T[s.id];
    if (!tx) { if (text) issues.push(s.id + ': no text'); continue; }
    dk[s.id] = tx;
    if (!tx.title) issues.push(s.id + ': no title');
    const np = (s.points || []).length, got = (tx.points || []).length;
    if (np !== got) issues.push(s.id + ': ' + got + ' point texts for ' + np + ' points');
    if (s.layout !== 'chapter' && s.layout !== 'cover' && !(tx.cues || []).length) issues.push(s.id + ': no narration cues');
    cueCount += (tx.cues || []).length;
    if (EVENT_WORDS[lang]) { const blob2 = [tx.title, tx.lead, tx.note, ...(tx.cues || []), ...(tx.points || []).flatMap((p) => [p.h, p.t, p.tag, ...(p.c || [])])].filter(Boolean).join(' '); const m2 = EVENT_WORDS[lang].exec(blob2); if (m2) (report.wording = report.wording || []).push(lang + ' ' + s.id + ': "' + m2[0] + '" (talk / slide wording does not belong in a guide)'); }
    // A section lead that mostly restates the first explanation reads as machine-made: say it once.
    if (tx.lead && (tx.cues || [])[0] && s.layout !== 'chapter') { const cjk = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(tx.lead), g = (x) => { const o = new Set(), t = String(x).toLowerCase(); if (cjk) { const u = t.replace(/[\s\p{P}\p{S}]+/gu, ''); for (let i = 0; i < u.length - 1; i++) o.add(u.slice(i, i + 2)); } else (t.match(/[\p{L}\p{N}]{4,}/gu) || []).forEach((w) => o.add(w)); return o; }; const a = g(tx.lead), b = g(tx.cues[0]); let hit = 0; a.forEach((x) => { if (b.has(x)) hit++; }); if (a.size >= (cjk ? 8 : 4) && hit / a.size >= (cjk ? 0.6 : 0.75)) (report.wording = report.wording || []).push(lang + ' ' + s.id + ': the lead repeats the first explanation (' + Math.round((hit / a.size) * 100) + '%): rewrite the lead or leave it out'); }
    if (lang === 'en') { const blob = [tx.title, tx.lead, tx.note, ...(tx.cues || []), ...(tx.points || []).flatMap((p) => [p.h, p.t])].filter(Boolean).join(' \n '); NOT_FOR_LEARNERS.forEach((re) => { const m = re.exec(blob); if (m) (report.wording = report.wording || []).push(s.id + ': "' + m[0] + '" (learner text must not talk about how the page was made)'); }); }
    if (lang === 'en') en[s.id] = (tx.cues || []).length;
    else if (en[s.id] !== undefined && (tx.cues || []).length !== en[s.id]) issues.push(s.id + ': ' + (tx.cues || []).length + ' cues, ' + baseName + ' has ' + en[s.id]);
    // What a layout draws beyond heading and text must exist in every language, in the same shape as English.
    if (lang !== 'en' && enAll[s.id]) { const e = enAll[s.id]; ['cols', 'axes', 'center', 'chart'].forEach((k) => { if (e[k] && !tx[k]) issues.push(s.id + ': "' + k + '" is missing (' + baseName + ' has it)'); }); (e.points || []).forEach((p, i) => { const q = (tx.points || [])[i] || {}; if (p.tag && !q.tag) issues.push(s.id + ' point ' + (i + 1) + ': no "tag"'); if (Array.isArray(p.c) && (q.c || []).length !== p.c.length) issues.push(s.id + ' point ' + (i + 1) + ': ' + (q.c || []).length + ' cells, ' + baseName + ' has ' + p.c.length); }); }
    (tx.cues || []).forEach((c, i) => { if (String(c).length > 260) issues.push(s.id + ' cue ' + (i + 1) + ': ' + String(c).length + ' characters (keep a subtitle under ~260)'); });
    if (s.widget && !tx.w && !s.widget.ref) issues.push(s.id + ': widget has no text (w)');
    if (s.widget && s.widget.ref && !tx.w && !(T.wg || {})[s.widget.ref]) issues.push(s.id + ': shared widget text wg.' + s.widget.ref + ' is missing');
  }
  if (text) { const stray = Object.keys(T).filter((k) => !ids.has(k) && !['site', 'ui', 'wg', 'sim'].includes(k)); if (stray.length) issues.push('text for sections that are not in slides.json (misspelt id?): ' + stray.join(', ')); }
  // Added narration for this language (extra paragraphs at the end of a section). A language without the text falls back to English.
  for (const a of additions.items) {
    const txt = a.text && a.text[lang];
    if (txt) { dk[a.slide] = dk[a.slide] || {}; (dk[a.slide].extra = dk[a.slide].extra || []).push({ id: a.id, t: txt }); cueCount++; if (String(txt).length > 260) issues.push(a.id + ': added narration is ' + String(txt).length + ' characters (keep a subtitle under ~260)'); }
  }
  const siteT = T.site || {};
  const common = { ...tpl.common, siteTitle: siteT.title || struct.title || 'Presentation', tagline: siteT.tagline || '' };
  const dir = join(site, 'assets', 'locales', lang);
  mkdirSync(dir, { recursive: true });
  const w = (ns, data) => writeFileSync(join(dir, ns + '.js'), '/* GENERATED by scripts/deck-build.mjs' + (ns === 'deck' || ns === 'common' ? ' from deck/text.' + lang + '.json. Edit the JSON, not this file.' : '. Not used by a deck-only site.') + ' */\nPF.addLocale(' + JSON.stringify(lang) + ', ' + JSON.stringify(ns) + ', ' + JSON.stringify(data, null, 1) + ');\n');
  w('common', common); w('deck', dk);
  if (stubOnly(join(dir, 'learn.js'), 'learn')) w('learn', { modules: {} });
  // Practice screens: the simulator's own buttons come from the skill, the words of each lab from deck/text.<lang>.json ("sim"). A sim.js somebody wrote by hand is left alone.
  const simPath = join(dir, 'sim.js'), simOurs = stubOnly(simPath, 'sim') || /^(\/\* TODO translate[^\n]*\n)?\/\* GENERATED by scripts\/deck-build\.mjs/.test(existsSync(simPath) ? readFileSync(simPath, 'utf8') : '');
  if (simOurs) w('sim', { ...(T.sim || {}), ui: { ...((tpl.sim || {}).ui || {}), ...((T.sim || {}).ui || {}) } });
  else if (T.sim) issues.push('assets/locales/' + lang + '/sim.js was written by hand, so "sim" in deck/text.' + lang + '.json is not used: keep the lab text in one of the two');
  if (quiet) { if (report.wording) { report.wording.length = wordingBefore; if (!wordingBefore) delete report.wording; } }
  else { report.langs[lang] = issues.length ? issues : 'ok'; report.cues[lang] = cueCount; }
  if (lang === 'en' && issues.length) enBad = true;
}
// Which added narration is still missing in which language -> deck/translate-todo.json / .md
for (const a of additions.items) {
  const have = Object.keys(a.text || {}), missing = langs.filter((l) => !(a.text && a.text[l]));
  if (missing.length) todo.push({ id: a.id, slide: a.slide, from: have[0], source: a.text[have[0]], missing });
}
const todoJson = join(site, 'deck', 'translate-todo.json'), todoMd = join(site, 'deck', 'translate-todo.md');
if (todo.length) {
  writeFileSync(todoJson, JSON.stringify(todo, null, 1));
  writeFileSync(todoMd, '# Added narration to translate\n\nFor each item, add the missing languages to `text` of the same id in `deck/additions.json` (keep the id), keep every line under 260 characters, then run deck-build and export-narration again.\n\n' + todo.map((x) => '- **' + x.id + '** (' + x.from + '): ' + x.source + '\n  missing: ' + x.missing.join(', ')).join('\n') + '\n');
} else for (const f of [todoJson, todoMd]) if (existsSync(f)) writeFileSync(f, f.endsWith('.json') ? '[]' : '# Added narration to translate\n\nNothing is waiting for a translation.\n');
report.additions.needTranslation = todo.length;
if (todo.length) report.additions.todo = 'deck/translate-todo.md';
if (report.wording && report.wording.length === 0) delete report.wording;
// Changes the author saved in admin.html live in assets/js/content/overrides.js and win over the text built here. Report them, so a rebuild never hides them.
const ovPath = join(site, 'assets', 'js', 'content', 'overrides.js');
if (existsSync(ovPath)) {
  try {
    const PFo = {}; new Function('window', 'PF', readFileSync(ovPath, 'utf8'))({ PF: PFo }, PFo);
    const ov = PFo.OVERRIDES || {}, ids = new Set(slides.map((s) => s.id)), texts = Object.values(ov.text || {}).reduce((a, o) => a + Object.keys(o).length, 0);
    const lists = Object.values(ov.cues || {}).reduce((a, o) => a + Object.keys(o).length, 0);
    const gone = [...Object.values(ov.text || {}).flatMap((o) => Object.keys(o).map((k) => k.split('.')[1])), ...Object.values(ov.cues || {}).flatMap((o) => Object.keys(o))].filter((id) => !ids.has(id));
    if (texts || lists) report.authorChanges = { file: 'assets/js/content/overrides.js', text: texts, narrationLists: lists, note: 'These win over the rebuilt text. To take the rebuilt wording instead, restore the section in admin.html (or delete its entries) and save.', ...(gone.length ? { sectionsNoLongerInDeck: [...new Set(gone)] } : {}) };
  } catch (e) { report.authorChanges = { error: 'overrides.js could not be read: ' + e.message }; }
}
report.status = enBad ? 'english-incomplete' : (Object.values(report.langs).some((v) => v !== 'ok') || todo.length || report.wording || report.missingMedia || report.layout) ? 'gaps' : 'ok';
console.log(JSON.stringify(report, null, 1));
process.exit(enBad ? 1 : 0);
