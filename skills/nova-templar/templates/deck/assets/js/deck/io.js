/* Import / export for subtitles, voice clips and reader-added narration. Everything runs in the browser (Blob downloads and
 * file inputs work from file://). Nothing is uploaded anywhere.
 *
 *   PF.io.cues(lang)                       every cue of the site in reading order: { id, group, title, text, kind, own }
 *   PF.io.text(lang, id, fallback)         cue text with the reader's own edits applied (io.setText/unsetText/hide/unhide: this browser only)
 *   PF.io.subtitles(cues, 'vtt'|'srt'|'csv', lang) -> string        PF.io.parseSubtitles(text) -> [{id,text}]
 *   PF.io.zip(files) -> Blob          PF.io.unzip(buf) -> Promise<[{name, data}]>    (store + deflate, no dependency)
 *   PF.io.adds                             narration the reader wrote on a page (kept in this browser until exported)
 *   PF.io.download(name, data, mime)       PF.io.toast(text) */
(function () {
  'use strict';
  const PF = window.PF;
  const { h } = PF.util;
  const io = (PF.io = {});
  const data = PF.store.data;
  const CPS = { en: 15, de: 14, fr: 15, es: 15, 'zh-Hant': 4.8, 'zh-Hans': 4.8, ja: 6.5, ko: 6.5 };
  const plain = (s) => String(s).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  io.plain = plain;
  io.seconds = (text, lang) => Math.max(2.4, plain(text).length / (CPS[lang] || 14) + 0.7);

  io.download = function (name, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  };
  let toastEl = null, toastT = 0;
  io.toast = function (text) {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.appendChild(toastEl); }
    toastEl.textContent = text; toastEl.style.display = ''; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, 3800);
  };

  // ------------------------------------------------------------ the reader's own narration (added on a page)
  const adds = () => (data.adds = Array.isArray(data.adds) ? data.adds : []);
  const saveAdds = () => PF.store.set({ adds: adds() });
  io.adds = {
    all: adds,
    forSlide: (slide) => adds().filter((a) => a.slide === slide),
    nextId(slide, builtIds) {
      let n = 0;
      [...adds().filter((a) => a.slide === slide).map((a) => a.id), ...(builtIds || [])].forEach((id) => { const m = /-u(\d+)$/.exec(id); if (m) n = Math.max(n, +m[1]); });
      return slide + '-u' + (n + 1);
    },
    add(slide, lang, text, builtIds) { const a = { id: io.adds.nextId(slide, builtIds), slide, lang, text: text.trim(), ts: Date.now() }; adds().push(a); saveAdds(); return a; },
    edit(id, text) { const a = adds().find((x) => x.id === id); if (a) { a.text = text.trim(); saveAdds(); } },
    remove(id) { data.adds = adds().filter((x) => x.id !== id); saveAdds(); },
    clear() { data.adds = []; saveAdds(); },
    /** The file that goes into <site>/deck/inbox/ so the next skill run folds these into the site. */
    file() { return JSON.stringify({ format: 'nova-templar-additions', version: 1, site: PF.SITE.id, exported: new Date().toISOString().slice(0, 10), items: adds().map((a) => ({ id: a.id, slide: a.slide, at: 'end', lang: a.lang, text: a.text })) }, null, 1); },
  };

  // ------------------------------------------------------------ the reader's own layer: edited and hidden narration (this browser only)
  const over = () => (data.subOver = data.subOver || {});
  io.text = (lang, id, fallback) => { const o = over()[lang]; return o && o[id] != null ? o[id] : fallback; };
  io.setText = (lang, map) => { const o = over(); o[lang] = Object.assign(o[lang] || {}, map); PF.store.set({ subOver: o }); };
  io.unsetText = (lang, id) => { const o = over(); if (o[lang]) { delete o[lang][id]; if (!Object.keys(o[lang]).length) delete o[lang]; } PF.store.set({ subOver: o }); };
  io.clearText = (lang) => { const o = over(); delete o[lang]; PF.store.set({ subOver: o }); };
  io.hasOverrides = (lang) => !!(over()[lang] && Object.keys(over()[lang]).length);
  io.isEdited = (lang, id) => !!(over()[lang] && over()[lang][id] != null);
  const hid = () => (data.cueHide = data.cueHide || {});
  io.hidden = (lang, id) => !!(hid()[lang] && hid()[lang][id]);
  io.hiddenIds = (lang) => Object.keys(hid()[lang] || {});
  io.hide = (lang, id) => { const o = hid(); (o[lang] = o[lang] || {})[id] = true; PF.store.set({ cueHide: o }); };
  io.unhide = (lang, id) => { const o = hid(); if (o[lang]) { delete o[lang][id]; if (!Object.keys(o[lang]).length) delete o[lang]; } PF.store.set({ cueHide: o }); };
  io.unhideAll = (lang) => { const o = hid(); delete o[lang]; PF.store.set({ cueHide: o }); };
  /** Subtitle file formats offered for download. */
  io.FORMATS = { vtt: { ext: 'vtt', mime: 'text/vtt;charset=utf-8' }, srt: { ext: 'srt', mime: 'application/x-subrip;charset=utf-8' }, csv: { ext: 'csv', mime: 'text/csv;charset=utf-8' } };
  io.format = () => (io.FORMATS[data.subFmt] ? data.subFmt : 'vtt');
  io.setFormat = (f) => { if (io.FORMATS[f]) PF.store.set({ subFmt: f }); };

  // ------------------------------------------------------------ cue list
  io.cues = function (lang) {
    lang = lang || PF.i18n.lang;
    const out = PF.deck ? PF.deck.cuesFor(lang) : [];
    const labs = (PF.i18n.get('sim.labs', lang)) || {};
    Object.keys(labs).forEach((labId) => Object.entries(labs[labId].steps || {}).forEach(([stepId, st]) => { if (st && st.desc) out.push({ id: 'lab-' + labId + '-' + stepId, group: labs[labId].title || labId, title: st.title || stepId, text: st.desc, kind: 'lab' }); }));
    return out.map((c) => ({ ...c, text: io.text(lang, c.id, c.text) }));
  };

  const ts = (sec, comma) => { const ms = Math.round(sec * 1000), p = (n, w = 2) => String(n).padStart(w, '0'); return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + (comma ? ',' : '.') + p(ms % 1000, 3); };
  const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  /** fmt: 'vtt' | 'srt' | 'csv' | 'md'. VTT/SRT carry the cue id as the cue identifier so an import can match it again. */
  io.subtitles = function (cues, fmt, lang) {
    lang = lang || PF.i18n.lang;
    let t = 0;
    const timed = cues.map((c) => { const d = io.seconds(c.text, lang); const r = { ...c, start: t, end: t + d }; t += d + 0.35; return r; });
    if (fmt === 'csv') return '﻿cueId,text,file\n' + timed.map((c) => [c.id, plain(c.text), 'assets/audio/' + lang + '/' + c.id + '.mp3'].map(q).join(',')).join('\n') + '\n';
    if (fmt === 'md') { let last = null; const L = ['# ' + PF.SITE.title + ' · ' + lang, '']; timed.forEach((c) => { if (c.group !== last) { L.push('', '## ' + c.group, ''); last = c.group; } L.push('- **' + c.id + '**  ' + plain(c.text)); }); return L.join('\n') + '\n'; }
    if (fmt === 'srt') return timed.map((c) => c.id + '\n' + ts(c.start, true) + ' --> ' + ts(c.end, true) + '\n' + plain(c.text) + '\n').join('\n');
    return 'WEBVTT\n\n' + timed.map((c) => c.id + '\n' + ts(c.start) + ' --> ' + ts(c.end) + '\n' + plain(c.text) + '\n').join('\n');
  };
  /** VTT / SRT / CSV text -> [{ id, text }]. The identifier line (or first CSV column) is the cue id; a plain number is the 1-based position. */
  io.parseSubtitles = function (src, order) {
    src = String(src).replace(/^﻿/, '').replace(/\r/g, '');
    const out = [];
    if (/^\s*cueId\s*,/i.test(src)) {
      src.split('\n').slice(1).join('\n').replace(/(?:^|\n)("(?:[^"]|"")*"|[^,\n]*),("(?:[^"]|"")*"|[^,\n]*)/g, (m, a, b) => { const un = (s) => s.replace(/^"|"$/g, '').replace(/""/g, '"'); if (un(a)) out.push({ id: un(a).trim(), text: un(b).trim() }); return ''; });
      return out;
    }
    src.split(/\n{2,}/).forEach((blk) => {
      const lines = blk.split('\n').map((l) => l.trim()).filter((l, i) => l || i); const ti = lines.findIndex((l) => l.includes('-->'));
      if (ti < 0) return;
      let id = ti > 0 ? lines[ti - 1] : '';
      if (/^\d+$/.test(id) && order && order[+id - 1]) id = order[+id - 1];
      const text = lines.slice(ti + 1).join(' ').trim();
      if (id && text) out.push({ id, text });
    });
    return out;
  };

  // ------------------------------------------------------------ zip (store) and unzip (store + deflate)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  io.zip = function (files) {                       // files: [{ name, data: Uint8Array }]
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    files.forEach((f) => {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true);
      parts.push(lh.buffer, name, f.data);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(ch.buffer, name); off += 30 + name.length + size;
    });
    const csize = central.reduce((a, b) => a + (b.byteLength !== undefined ? b.byteLength : b.length), 0);
    const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  };
  io.unzip = async function (buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), out = [];
    let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) return out;
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (name.endsWith('/')) continue;
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.slice(start, start + csize);
      if (method === 0) out.push({ name, data: raw });
      else if (method === 8 && typeof DecompressionStream === 'function') { const ds = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); out.push({ name, data: new Uint8Array(await new Response(ds).arrayBuffer()) }); }
    }
    return out;
  };

  // ------------------------------------------------------------ voice import: loose files, a folder, or a zip
  const AUD = /\.(mp3|m4a|ogg|wav|webm|aac)$/i;
  const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', aac: 'audio/aac' };
  /** files: FileList. Returns { added, unknown, skipped } so the UI can say what happened. */
  io.importVoice = async function (files) {
    const langs = PF.LANGS.map((l) => l.code), res = { added: 0, unknown: [], skipped: [] };
    const known = {}; langs.forEach((l) => { known[l] = new Set(io.cues(l).map((c) => c.id)); });
    const items = [];
    for (const f of [...files]) {
      const rel = f.webkitRelativePath || f.name;
      if (/\.zip$/i.test(f.name)) { (await io.unzip(await f.arrayBuffer())).forEach((z) => items.push({ path: z.name, blob: new Blob([z.data], { type: MIME[(z.name.split('.').pop() || '').toLowerCase()] || 'audio/mpeg' }) })); }
      else items.push({ path: rel, blob: f });
    }
    for (const it of items) {
      const parts = it.path.split(/[\\/]/), file = parts.pop();
      if (!AUD.test(file)) { res.skipped.push(file); continue; }
      const id = file.replace(AUD, ''), ext = (file.match(AUD)[1] || 'mp3').toLowerCase();
      const lang = parts.slice().reverse().find((p) => langs.includes(p)) || PF.i18n.lang;
      if (!known[lang].has(id)) { res.unknown.push(lang + '/' + id); continue; }
      await PF.audio.put(id, lang, it.blob.type ? it.blob : new Blob([it.blob], { type: MIME[ext] || 'audio/mpeg' }), id + '.' + ext);
      res.added++;
    }
    return res;
  };
  /** ids: cue ids. Zips the clips this browser holds (imported ones) as assets/audio/<lang>/<cueId>.<ext>. */
  io.exportVoice = async function (ids, lang) {
    lang = lang || PF.i18n.lang; const files = [];
    for (const id of ids) { const b = await PF.audio.blob(id, lang); if (b) files.push({ name: 'assets/audio/' + lang + '/' + id + '.' + b.ext, data: new Uint8Array(await b.blob.arrayBuffer()) }); }
    return files.length ? { blob: io.zip(files), count: files.length } : null;
  };
})();
