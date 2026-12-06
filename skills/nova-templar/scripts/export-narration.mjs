#!/usr/bin/env node
/* nova-templar export-narration: write everything a person (or another AI) needs to record or generate the voice.
 *
 *   node export-narration.mjs <site-dir> [--out narration] [--ffprobe ffprobe]
 *
 * For every language of the site it writes <out>/<lang>/
 *   script.md        the narration as a readable script, grouped by slide: hand this to a voice actor or a text-to-speech AI
 *   subtitles.vtt    WebVTT, one global timeline over the whole deck      (also .srt)
 *   cues.csv         cueId, text, file to deliver, seconds
 * and <out>/dubbing-manifest.json (all languages) and <out>/README.txt (how to deliver the clips).
 *
 * Voice clips are named after the cue and dropped into the site:   assets/audio/<lang>/<cueId>.mp3
 * The site plays a clip when it exists and shows the subtitle either way; nothing needs rebuilding.
 * Timings: a clip already in assets/audio/<lang>/ is measured with ffprobe (if installed), so re-running this after the
 * voice is delivered gives subtitles that match the real audio. A cue without a clip uses the reading-time estimate
 * (CJK text is read slower per character than English or German; see CPS below), which is only a first guess.
 * Covers deck slides (deck.<id>.cues) and lab steps (sim.labs.<lab>.steps.<step>.desc). No dependencies; Node 18+. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const site = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
if (!site || !existsSync(join(site, 'index.html'))) { console.error(JSON.stringify({ status: 'error', error: 'usage: export-narration.mjs <site-dir>' })); process.exit(1); }
const outDir = join(site, arg('out', 'narration'));
const ffprobe = arg('ffprobe', 'ffprobe');
const CPS = { en: 15, de: 14, fr: 15, es: 15, 'zh-Hant': 4.8, 'zh-Hans': 4.8, ja: 6.5, ko: 6.5 }; // keep in step with assets/js/deck/io.js
const plain = (s) => String(s).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
const estimate = (text, lang) => Math.max(2.4, plain(text).length / (CPS[lang] || 14) + 0.7);

// Load the site's own data files the way the browser does, into a stub PF (no DOM needed).
const PF = { locales: {}, SITE: null };
PF.addLocale = (lang, ns, data) => { PF.locales[lang] = PF.locales[lang] || {}; const cur = PF.locales[lang][ns] || {}; PF.locales[lang][ns] = Object.assign(cur, data); };
const ctx = vm.createContext({ window: { PF }, PF, console });
const run = (rel) => { const p = join(site, rel); if (existsSync(p)) vm.runInContext(readFileSync(p, 'utf8'), ctx, { filename: rel }); };
run('assets/js/content/site.js');
run('assets/js/content/deck.js');
run('assets/js/content/overrides.js');      // changes the author saved in admin.html: the dubbing files must match what the site shows
const langs = (PF.SITE.langs || []).map((l) => l.code);
for (const l of langs) for (const ns of PF.SITE.namespaces) run('assets/locales/' + l + '/' + ns + '.js');
const DECK = PF.DECK || [];

function duration(file, text, lang) {
  if (existsSync(file)) {
    const r = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
    const d = parseFloat((r.stdout || '').trim());
    if (r.status === 0 && d > 0) return { sec: d, measured: true };
  }
  return { sec: estimate(text, lang), measured: false };
}
const ts = (sec, comma) => { const ms = Math.round(sec * 1000); const p = (n, w = 2) => String(n).padStart(w, '0'); return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + (comma ? ',' : '.') + p(ms % 1000, 3); };
const csv = (v) => '"' + String(v).replace(/"/g, '""') + '"';

// Which clips exist -> PF.AUDIO (a page on disk cannot list a folder). deck-build writes the same file; this covers sites without a deck.
const audioMap = {};
for (const l of langs) { const d = join(site, 'assets', 'audio', l); if (existsSync(d)) for (const f of readdirSync(d)) { const m = /^(.+)\.(mp3|m4a|ogg|wav)$/i.exec(f); if (m) (audioMap[l] = audioMap[l] || {})[m[1]] = m[2].toLowerCase(); } }
mkdirSync(join(site, 'assets', 'js', 'content'), { recursive: true });
const audioJs = ['/* GENERATED from the files in assets/audio/<lang>/ (a page opened from disk cannot list a folder). */', 'window.PF = window.PF || {};', 'PF.AUDIO = ' + JSON.stringify(audioMap, null, 1) + ';', ''].join(String.fromCharCode(10));
writeFileSync(join(site, 'assets', 'js', 'content', 'audio.js'), audioJs);
mkdirSync(outDir, { recursive: true });
const manifest = { site: PF.SITE.id, generated: new Date().toISOString().slice(0, 10), audioFolder: 'assets/audio/<lang>/<cueId>.mp3', languages: {} };
const summary = {};
for (const lang of langs) {
  const L = PF.locales[lang] || {};
  const cues = [];
  DECK.forEach((s) => {
    const tx = (L.deck || {})[s.id]; if (!tx) return;
    const ov = PF.OVERRIDES || {}, title = ((ov.text || {})[lang] || {})['deck.' + s.id + '.title'] || tx.title || s.id, list = ((ov.cues || {})[lang] || {})[s.id];
    if (Array.isArray(list)) { list.forEach((c) => cues.push({ id: c.id, group: s.id, groupTitle: title, text: plain(c.t), kind: 'slide' })); return; }
    (tx.cues || []).forEach((c, i) => cues.push({ id: s.id + '-c' + (i + 1), group: s.id, groupTitle: title, text: plain(c), kind: 'slide' }));
    (tx.extra || []).forEach((e) => cues.push({ id: e.id, group: s.id, groupTitle: title, text: plain(e.t), kind: 'slide' }));
  });
  const labs = (L.sim && L.sim.labs) || {};
  for (const labId of Object.keys(labs)) for (const [stepId, st] of Object.entries(labs[labId].steps || {})) if (st && st.desc) cues.push({ id: 'lab-' + labId + '-' + stepId, group: 'lab-' + labId, groupTitle: labs[labId].title || labId, text: plain(st.desc), kind: 'lab' });
  const dir = join(outDir, lang); mkdirSync(dir, { recursive: true });
  let t = 0, measured = 0, lastGroup = null; const vtt = ['WEBVTT', ''], srt = [], md = ['# Narration script · ' + lang, '', 'Read each cue as one take. Deliver one audio file per cue, named exactly as shown.', ''], rows = ['cueId,text,file,seconds,timing'];
  cues.forEach((c, n) => {
    const file = 'assets/audio/' + lang + '/' + c.id + '.' + ((audioMap[lang] || {})[c.id] || 'mp3');
    const d = duration(join(site, file), c.text, lang); if (d.measured) measured++;
    c.file = file; c.seconds = +d.sec.toFixed(2); c.start = t; c.end = t + d.sec; c.timing = d.measured ? 'measured' : 'estimated';
    if (c.group !== lastGroup) { md.push('## ' + c.groupTitle + '  `' + c.group + '`', ''); if (lastGroup !== null && c.kind === 'slide') t += 0.8; c.start = t; c.end = t + d.sec; lastGroup = c.group; }
    md.push('- **' + c.id + '**  (' + c.seconds + ' s)  ' + c.text);
    vtt.push(c.id, ts(c.start) + ' --> ' + ts(c.end), c.text, ''); srt.push(String(n + 1), ts(c.start, true) + ' --> ' + ts(c.end, true), c.text, '');
    rows.push([c.id, c.text, c.file, c.seconds, c.timing].map(csv).join(','));
    t = c.end + 0.35;
  });
  md.push('');
  writeFileSync(join(dir, 'script.md'), md.join('\n')); writeFileSync(join(dir, 'subtitles.vtt'), vtt.join('\n')); writeFileSync(join(dir, 'subtitles.srt'), srt.join('\n')); writeFileSync(join(dir, 'cues.csv'), '﻿' + rows.join('\n') + '\n');
  manifest.languages[lang] = cues.map((c) => ({ cueId: c.id, text: c.text, file: c.file, seconds: c.seconds, timing: c.timing }));
  summary[lang] = { cues: cues.length, characters: cues.reduce((a, c) => a + c.text.length, 0), minutes: +(t / 60).toFixed(1), withAudio: measured };
}
writeFileSync(join(outDir, 'dubbing-manifest.json'), JSON.stringify(manifest, null, 1));
writeFileSync(join(outDir, 'README.txt'), `Recording the voice
===================
1. Give a language's script.md (or cues.csv / dubbing-manifest.json) to the person or AI that records the speech.
2. Ask for ONE audio file per line, named exactly like the line id (the cueId column), as mp3 (m4a, ogg and wav also work):
     assets/audio/en/s04-c1.mp3      assets/audio/zh-Hant/s04-c1.mp3
   Each line is a sentence or two, so each file is a few seconds long.
3. Open admin.html (Chrome or Edge), connect the site folder once, and drop the files, a folder of them, or a zip anywhere on the page:
   they are saved into assets/audio/<language>/ and index.html plays them after a reload.
   Or copy the files into the site folder yourself, then run deck-build.mjs once so the site learns which clips exist.
4. Listen buttons, the voice switch and the subtitle switch appear for every language that has clips. Lines without a clip stay plain text.
5. After recording, run export-narration.mjs again: the subtitle timings are then measured from the real clips.
If a line's text changes later, record that line again (same file name) and replace the old file.
`);
console.log(JSON.stringify({ status: 'ok', out: outDir, languages: summary }, null, 1));
