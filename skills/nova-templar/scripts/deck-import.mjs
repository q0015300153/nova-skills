#!/usr/bin/env node
/* nova-templar deck-import: read a .pptx (zero dependencies, no Python, no Office) and write what a teaching site needs.
 *
 *   node deck-import.mjs <file.pptx> <site-dir> [--lang zh-Hant] [--no-media] [--ffmpeg <path>]
 *
 * Writes (never overwrites an existing slides.json / text file, only deck/source.json and assets/media/*):
 *   <site>/deck/source.json            every slide: text blocks in reading order, tables, speaker notes, links, media
 *   <site>/deck/_import/slides.draft.json      a first guess at the structure (layout, points) to copy to slides.json and edit
 *   <site>/deck/_import/text.<lang>.draft.json the matching draft text (title / lead / points / cues) for the source language
 *   <site>/assets/media/*              pictures and videos the slides use (emf/wmf are skipped: browsers cannot show them)
 * A GIF over 4 MB is converted to a looping mp4 when ffmpeg is installed (otherwise it is copied as is).
 * Speaker notes become the first draft of the narration; with no notes the narration must be written. */
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const fail = (m) => { console.error(JSON.stringify({ status: 'error', error: m })); process.exit(1); };
const pptx = process.argv[2] && !process.argv[2].startsWith('--') ? resolve(process.argv[2]) : null;
const site = process.argv[3] && !process.argv[3].startsWith('--') ? resolve(process.argv[3]) : null;
if (!pptx || !site) fail('usage: deck-import.mjs <file.pptx> <site-dir> [--lang zh-Hant] [--no-media]');
if (!existsSync(pptx)) fail('file not found: ' + pptx);
const srcLang = arg('lang', 'en');
const withMedia = !process.argv.includes('--no-media');
const ffmpeg = arg('ffmpeg', 'ffmpeg');

// ---------------------------------------------------------------- minimal zip reader (central directory + raw inflate)
const buf = readFileSync(pptx);
let eocd = -1;
for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
if (eocd < 0) fail('not a zip/pptx file');
const count = buf.readUInt16LE(eocd + 10);
let p = buf.readUInt32LE(eocd + 16);
const entries = new Map();
for (let n = 0; n < count; n++) {
  if (buf.readUInt32LE(p) !== 0x02014b50) fail('corrupt zip directory');
  const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
  const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
  entries.set(buf.toString('utf8', p + 46, p + 46 + nl), { method, csize, usize, off });
  p += 46 + nl + el + cl;
}
function read(name) {
  const e = entries.get(name);
  if (!e) return null;
  const o = e.off + 30 + buf.readUInt16LE(e.off + 26) + buf.readUInt16LE(e.off + 28);
  const raw = buf.subarray(o, o + e.csize);
  return e.method === 0 ? Buffer.from(raw) : inflateRawSync(raw);
}
const text = (name) => { const b = read(name); return b ? b.toString('utf8') : null; };

// ---------------------------------------------------------------- xml helpers (regex based; enough for OOXML slides)
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attr = (tag, name) => { const m = new RegExp('\\s' + name + '="([^"]*)"').exec(tag); return m ? unesc(m[1]) : null; };
const rels = (path) => {
  const dir = path.slice(0, path.lastIndexOf('/') + 1), file = path.slice(path.lastIndexOf('/') + 1);
  const x = text(dir + '_rels/' + file + '.rels'); const map = {};
  if (!x) return map;
  for (const m of x.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attr(m[0], 'Id'), type = (attr(m[0], 'Type') || '').split('/').pop(); let target = attr(m[0], 'Target');
    if (!id || !target) continue;
    const external = attr(m[0], 'TargetMode') === 'External';
    if (!external && !target.startsWith('/')) { const parts = (dir + target).split('/'); const out = []; for (const s of parts) { if (s === '..') out.pop(); else if (s !== '.') out.push(s); } target = out.join('/'); }
    else if (!external) target = target.slice(1);
    map[id] = { type, target, external };
  }
  return map;
};
function paragraphs(xml, relMap, links) {
  const out = [];
  for (const pm of xml.matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)) {
    let line = '';
    for (const r of pm[0].matchAll(/<a:r\b[\s\S]*?<\/a:r>|<a:br\s*\/>/g)) {
      if (r[0].startsWith('<a:br')) { line += '\n'; continue; }
      const t = /<a:t>([\s\S]*?)<\/a:t>|<a:t\s*\/>/.exec(r[0]); const s = t && t[1] ? unesc(t[1]) : '';
      line += s;
      const hl = /<a:hlinkClick\b[^>]*r:id="([^"]+)"/.exec(r[0]);
      if (hl && relMap[hl[1]] && relMap[hl[1]].external && s.trim()) links.push({ text: s.trim(), url: relMap[hl[1]].target });
    }
    if (line.trim()) out.push(line.trim());
  }
  return out;
}

// ---------------------------------------------------------------- slide order
const pres = text('ppt/presentation.xml'); const presRels = rels('ppt/presentation.xml');
if (!pres) fail('ppt/presentation.xml missing');
const slidePaths = [...pres.matchAll(/<p:sldId\b[^>]*>/g)].map((m) => presRels[attr(m[0], 'r:id')]).filter(Boolean).map((r) => r.target);

mkdirSync(join(site, 'deck'), { recursive: true });
const mediaDir = join(site, 'assets', 'media');
if (withMedia) mkdirSync(mediaDir, { recursive: true });
const MEDIA_OK = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.mp4', '.webm', '.mov', '.m4v', '.mp3', '.wav', '.m4a']);
const done = new Map();
function saveMedia(zipPath, n) {
  if (done.has(zipPath)) return done.get(zipPath);
  const ext = extname(zipPath).toLowerCase();
  if (!MEDIA_OK.has(ext)) { done.set(zipPath, null); return null; }
  const data = read(zipPath);
  if (!data) { done.set(zipPath, null); return null; }
  let name = 's' + String(n).padStart(2, '0') + '-' + basename(zipPath).toLowerCase(), kind = /^\.(mp4|webm|mov|m4v)$/.test(ext) ? 'video' : /^\.(mp3|wav|m4a)$/.test(ext) ? 'audio' : 'image', loop = false;
  let out = data;
  if (withMedia) {
    if (ext === '.gif' && data.length > 4e6) {
      const tmpIn = join(mediaDir, name), mp4 = name.replace(/\.gif$/, '.mp4');
      writeFileSync(tmpIn, data);
      const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', tmpIn, '-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-an', join(mediaDir, mp4)], { encoding: 'utf8' });
      if (r.status === 0) { try { out = null; spawnSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', tmpIn] : [tmpIn]); } catch (e) { /* keep */ } name = mp4; kind = 'video'; loop = true; }
    }
    if (out) writeFileSync(join(mediaDir, name), out);
  }
  const info = { file: 'assets/media/' + name, kind, bytes: statSync(join(mediaDir, name), { throwIfNoEntry: false })?.size ?? data.length, ...(loop ? { loop: true } : {}) };
  done.set(zipPath, info);
  return info;
}

// ---------------------------------------------------------------- per slide
const slides = [];
slidePaths.forEach((sp, idx) => {
  const n = idx + 1;
  const xml = text(sp) || ''; const rm = rels(sp);
  const links = [], blocks = [], tables = [], media = [];
  for (const m of xml.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>|<p:graphicFrame\b[\s\S]*?<\/p:graphicFrame>|<p:pic\b[\s\S]*?<\/p:pic>/g)) {
    const el = m[0];
    if (el.startsWith('<p:graphicFrame')) {
      if (el.includes('<a:tbl>')) {
        const rows = [...el.matchAll(/<a:tr\b[\s\S]*?<\/a:tr>/g)].map((tr) => [...tr[0].matchAll(/<a:tc\b[\s\S]*?<\/a:tc>/g)].map((tc) => paragraphs(tc[0], rm, links).join(' / ')));
        tables.push(rows);
      }
      continue;
    }
    if (el.startsWith('<p:pic')) {
      const name = attr((/<p:cNvPr\b[^>]*>/.exec(el) || [''])[0], 'name') || '';
      const descr = attr((/<p:cNvPr\b[^>]*>/.exec(el) || [''])[0], 'descr') || '';
      const vid = /<p14:media\b[^>]*r:embed="([^"]+)"/.exec(el) || /<a:(?:video|audio)File\b[^>]*r:link="([^"]+)"/.exec(el);
      const emb = /<a:blip\b[^>]*r:embed="([^"]+)"/.exec(el);
      const ref = vid ? rm[vid[1]] : emb ? rm[emb[1]] : null;
      if (ref && !ref.external) { const info = saveMedia(ref.target, n); if (info) media.push({ ...info, name, alt: descr, poster: vid && emb && rm[emb[1]] ? rm[emb[1]].target : undefined }); }
      continue;
    }
    const ph = /<p:ph\b[^>]*>/.exec(el);
    const paras = paragraphs(el, rm, links);
    if (paras.length) blocks.push({ t: paras.join('\n'), ...(ph && /type="(title|ctrTitle)"/.test(ph[0]) ? { title: true } : {}) });
  }
  const notesRel = Object.values(rm).find((r) => r.type === 'notesSlide');
  let notes = '';
  if (notesRel) { const nx = text(notesRel.target) || ''; notes = [...nx.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>/g)].filter((s) => /type="body"/.test(s[0])).map((s) => paragraphs(s[0], {}, []).join('\n')).join('\n').trim(); }
  const seen = new Set();
  slides.push({ n, texts: blocks.map((b) => b.t), titleGuess: (blocks.find((b) => b.title) || blocks[0] || {}).t || '', tables, notes, links: links.filter((l) => !seen.has(l.url) && seen.add(l.url)), media: media.filter((x, i, a) => a.findIndex((y) => y.file === x.file) === i) });
});

writeFileSync(join(site, 'deck', 'source.json'), JSON.stringify({ file: basename(pptx), lang: srcLang, count: slides.length, slides }, null, 1));

// ---------------------------------------------------------------- draft structure + text (a starting point, not a result)
const dStruct = [], dText = {};
for (const s of slides) {
  const id = 's' + String(s.n).padStart(2, '0');
  const short = s.texts.length <= 3 && s.texts.every((t) => t.length < 40);
  const layout = !s.texts.length ? 'media' : s.n === 1 ? 'cover' : short && !s.media.length && !s.tables.length ? 'chapter' : 'grid';
  const title = (s.titleGuess || '').split('\n')[0];
  const body = s.texts.filter((t) => t !== s.titleGuess);
  dStruct.push({ id, layout, ...(s.media.length ? { media: s.media.filter((m) => m.bytes > 20000).map((m) => m.file) } : {}), ...(s.tables.length ? { table: s.tables[0] } : {}), points: body.slice(0, 8).map(() => ({})) });
  const notes = s.notes ? s.notes.split(/\n+/) : [];
  dText[id] = { title, lead: layout === 'grid' ? body[0] || '' : '', points: body.slice(layout === 'grid' ? 1 : 0, 9).map((t) => { const [h, ...r] = t.split('\n'); return { h, t: r.join(' ') }; }), cues: notes.length ? notes : [title] };
}
mkdirSync(join(site, 'deck', '_import'), { recursive: true });
writeFileSync(join(site, 'deck', '_import', 'slides.draft.json'), JSON.stringify({ slides: dStruct }, null, 1));
writeFileSync(join(site, 'deck', '_import', 'text.' + srcLang + '.draft.json'), JSON.stringify(dText, null, 1));

const sz = [...done.values()].filter(Boolean).reduce((a, m) => a + m.bytes, 0);
console.log(JSON.stringify({ status: 'ok', slides: slides.length, withNotes: slides.filter((s) => s.notes).length, tables: slides.reduce((a, s) => a + s.tables.length, 0),
  media: { files: [...done.values()].filter(Boolean).length, mb: +(sz / 1e6).toFixed(1), skipped: [...done].filter(([, v]) => !v).length },
  wrote: ['deck/source.json', 'deck/_import/slides.draft.json', 'deck/_import/text.' + srcLang + '.draft.json'],
  next: ['copy deck/_import/slides.draft.json to deck/slides.json and edit it', 'write deck/text.<lang>.json for every language (title, lead, points[{h,t}], cues[])', 'node deck-build.mjs ' + site] }, null, 2));
